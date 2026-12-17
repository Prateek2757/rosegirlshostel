import { NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/src/lib/db/prisma";
import { checkRateLimit, getClientIp } from "@/src/lib/security/rate-limit";
import { applicationSchema } from "@/src/lib/validation/schemas";

// Public intake only. Reviewing and approving admissions remains admin-only.
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Please submit the form from our website." }, { status: 403 });
  }

  const ip = await getClientIp();
  const limit = checkRateLimit(`application:${ip}`, 5, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Please try again in ${limit.retryAfterSeconds} seconds.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please submit a valid application." }, { status: 400 });
  }
  const parsed = applicationSchema.safeParse(body);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "");
      if (field && !errors[field]) errors[field] = issue.message;
    }
    return NextResponse.json({ error: "Please check the highlighted fields.", errors }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Online applications are temporarily unavailable. Please call or WhatsApp us." },
      { status: 503 },
    );
  }

  try {
    const branch = await db.branch.findUnique({ where: { slug: "mid-baneshwor" } });
    if (!branch?.active) {
      return NextResponse.json(
        { error: "Online applications are temporarily unavailable. Please contact the hostel." },
        { status: 503 },
      );
    }
    const d = parsed.data;
    await db.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          branchId: branch.id,
          legalName: d.legalName,
          phone: d.phone,
          dob: d.dob ? new Date(`${d.dob}T00:00:00Z`) : null,
          address: d.address,
          institution: d.institution,
          course: d.course || null,
          year: d.year || null,
          dietary: d.dietary || null,
          emergencyNotes: d.emergencyNotes || null,
          status: "APPLICANT",
          emergencyContacts: {
            create: { name: d.emergencyName, relationship: d.emergencyRelationship, phone: d.emergencyPhone },
          },
        },
      });
      const admission = await tx.admission.create({
        data: {
          studentId: student.id,
          branchId: branch.id,
          status: "SUBMITTED",
          preferredRoom: d.preferredRoom,
          joiningDate: new Date(`${d.joiningDate}T00:00:00Z`),
          // Zero means pending; staff must confirm a positive fee before approval.
          agreedFee: "0.00",
          policyVersion: "v1.0",
          notes: "Submitted through the public student application form. Fee to be confirmed.",
        },
      });
      // Guest applicants have no profile to attach to the authenticated Consent model.
      await tx.auditLog.create({
        data: {
          branchId: branch.id,
          action: "PUBLIC_APPLICATION_SUBMITTED",
          entityType: "Admission",
          entityId: admission.id,
          metadata: { source: "WEBSITE", acceptPolicy: true, policyVersion: "v1.0", scope: "ADMISSION_AND_PRIVACY" },
        },
      });
    });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch {
    console.error("[public_application_error] Failed to save application.");
    return NextResponse.json(
      { error: "We could not save your application. Please try again or contact the hostel." },
      { status: 500 },
    );
  }
}
