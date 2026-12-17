import { NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/src/lib/db/prisma";
import { checkRateLimit, getClientIp } from "@/src/lib/security/rate-limit";
import { recordAuditLog } from "@/src/lib/security/audit";
import { enquirySchema, mapRoomSlugToType } from "@/src/lib/validation/schemas";
import { EnquirySource } from "@/src/generated/prisma/client";

export async function POST(request: Request) {
  const ip = await getClientIp();
  const limit = checkRateLimit(`api-enquiry:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 },
    );
  }

  try {
    const body = await request.json();
    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const branch = await db.branch.findFirst({ where: { active: true } });
    if (!branch) {
      return NextResponse.json({ error: "No active branch found." }, { status: 503 });
    }

    const roomType = mapRoomSlugToType(data.room);
    const enquiry = await db.$transaction(async (tx) => {
      const created = await tx.enquiry.create({
        data: {
          branchId: branch.id,
          name: data.name,
          phone: data.phone,
          email: data.email || null,
          college: data.college || null,
          occupation: data.occupation || null,
          roomType,
          moveIn: new Date(`${data.moveInDate}T00:00:00Z`),
          message: data.message || null,
          intent: data.intent,
          source: data.source as EnquirySource,
          status: "NEW",
        },
      });
      await tx.leadActivity.create({
        data: {
          enquiryId: created.id,
          kind: "ENQUIRY_CREATED",
          note: `API enquiry (${data.source}) for ${roomType}.`,
        },
      });
      return created;
    });

    await recordAuditLog({
      branchId: branch.id,
      action: "ENQUIRY_CREATED",
      entityType: "Enquiry",
      entityId: enquiry.id,
      metadata: { source: data.source, roomType },
    });

    return NextResponse.json({ id: enquiry.id, status: enquiry.status }, { status: 201 });
  } catch (err) {
    console.error("[api_enquiries_error]", err);
    return NextResponse.json({ error: "Failed to record enquiry." }, { status: 500 });
  }
}

