import { NextResponse } from "next/server";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/src/lib/db/prisma";
import { checkRateLimit, getClientIp } from "@/src/lib/security/rate-limit";
import { recordAuditLog } from "@/src/lib/security/audit";
import { mapRoomSlugToType, normalizeNepalPhone } from "@/src/lib/validation/schemas";
import { EnquirySource, EnquiryStatus, VisitStatus } from "@/src/generated/prisma/client";

const visitSlotSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().transform(normalizeNepalPhone).refine((v) => /^\+?\d{8,15}$/.test(v)),
    email: z.string().trim().email().optional().or(z.literal("")),
    room: z.string().trim().optional(),
    startsAt: z.string().min(1),
    endsAt: z.string().min(1),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((d) => new Date(d.endsAt) > new Date(d.startsAt), {
    message: "Visit end time must be after start time.",
    path: ["endsAt"],
  });

const MAX_CONCURRENT_VISITS_PER_SLOT = 3;

export async function POST(request: Request) {
  const ip = await getClientIp();
  const limit = checkRateLimit(`api-visit:${ip}`, 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured yet." }, { status: 503 });
  }

  try {
    const body = await request.json();
    const parsed = visitSlotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid visit request.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const startsAt = new Date(data.startsAt);
    const endsAt = new Date(data.endsAt);

    if (startsAt <= new Date()) {
      return NextResponse.json({ error: "Visit slot must be in the future." }, { status: 400 });
    }

    const branch = await db.branch.findFirst({ where: { active: true } });
    if (!branch) {
      return NextResponse.json({ error: "No active branch found." }, { status: 503 });
    }

    const overlapping = await db.visit.count({
      where: {
        status: VisitStatus.SCHEDULED,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    });

    if (overlapping >= MAX_CONCURRENT_VISITS_PER_SLOT) {
      return NextResponse.json(
        { error: "Selected visit slot is full. Please choose another time." },
        { status: 409 },
      );
    }

    const result = await db.$transaction(async (tx) => {
      const enquiry = await tx.enquiry.create({
        data: {
          branchId: branch.id,
          name: data.name,
          phone: data.phone,
          email: data.email || null,
          roomType: mapRoomSlugToType(data.room),
          intent: "visit",
          source: EnquirySource.WEBSITE,
          status: EnquiryStatus.VISIT_BOOKED,
        },
      });

      const visit = await tx.visit.create({
        data: {
          enquiryId: enquiry.id,
          startsAt,
          endsAt,
          status: VisitStatus.SCHEDULED,
          notes: data.notes ?? null,
        },
      });

      await tx.leadActivity.create({
        data: {
          enquiryId: enquiry.id,
          kind: "VISIT_SCHEDULED",
          note: `Visit slot booked for ${startsAt.toISOString()}.`,
        },
      });

      return { enquiry, visit };
    });

    await recordAuditLog({
      branchId: branch.id,
      action: "VISIT_BOOKED",
      entityType: "Visit",
      entityId: result.visit.id,
      metadata: { enquiryId: result.enquiry.id },
    });

    return NextResponse.json(
      { enquiryId: result.enquiry.id, visitId: result.visit.id, status: result.visit.status },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api_visits_error]", err);
    return NextResponse.json({ error: "Failed to schedule visit." }, { status: 500 });
  }
}

