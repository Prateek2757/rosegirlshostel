import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiStudent } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { complaintSchema, visitorSchema } from "@/src/lib/validation/schemas";
import { ComplaintStatus, RoomType, VisitorStatus } from "@/src/generated/prisma/client";

export async function GET() {
  try {
    const { activeAdmission } = await requireApiStudent();
    if (!activeAdmission) {
      return NextResponse.json({
        complaints: [],
        roomChangeRequests: [],
        checkoutRequests: [],
        visitors: [],
      });
    }

    const [complaints, roomChangeRequests, checkoutRequests, visitors] = await Promise.all([
      db.complaint.findMany({
        where: { admissionId: activeAdmission.id },
        orderBy: { createdAt: "desc" },
        include: {
          events: {
            orderBy: { occurredAt: "desc" },
            include: { actor: { select: { name: true } } },
          },
        },
      }),
      db.roomChangeRequest.findMany({
        where: { admissionId: activeAdmission.id },
        orderBy: { createdAt: "desc" },
      }),
      db.checkoutRequest.findMany({
        where: { admissionId: activeAdmission.id },
        orderBy: { createdAt: "desc" },
      }),
      db.visitor.findMany({
        where: { admissionId: activeAdmission.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      complaints,
      roomChangeRequests,
      checkoutRequests,
      visitors,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const requestActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("COMPLAINT"),
    data: complaintSchema,
  }),
  z.object({
    kind: z.literal("ROOM_CHANGE"),
    preferredType: z.nativeEnum(RoomType).optional(),
    reason: z.string().trim().min(5).max(500),
  }),
  z.object({
    kind: z.literal("CHECKOUT"),
    requestedDate: z.string().min(4),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    kind: z.literal("VISITOR"),
    data: visitorSchema,
  }),
]);

export async function POST(request: Request) {
  try {
    const { identity, activeAdmission } = await requireApiStudent();
    if (!activeAdmission) {
      return NextResponse.json({ error: "No active hostel admission found." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = requestActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        { status: 400 },
      );
    }

    const d = parsed.data;
    if (d.kind === "COMPLAINT") {
      const complaint = await db.$transaction(async (tx) => {
        const created = await tx.complaint.create({
          data: {
            admissionId: activeAdmission.id,
            category: d.data.category,
            priority: d.data.priority,
            subject: d.data.subject,
            body: d.data.body,
            status: ComplaintStatus.OPEN,
          },
        });
        await tx.complaintEvent.create({
          data: {
            complaintId: created.id,
            actorId: identity.profileId,
            status: ComplaintStatus.OPEN,
            message: "Ticket submitted by resident.",
          },
        });
        return created;
      });
      await recordAuditLog({
        branchId: identity.activeBranchId,
        actorId: identity.profileId,
        action: "COMPLAINT_CREATED",
        entityType: "Complaint",
        entityId: complaint.id,
      });
      return NextResponse.json({ complaint }, { status: 201 });
    }

    if (d.kind === "ROOM_CHANGE") {
      const req = await db.roomChangeRequest.create({
        data: {
          admissionId: activeAdmission.id,
          preferredType: d.preferredType ?? null,
          reason: d.reason,
        },
      });
      return NextResponse.json({ request: req }, { status: 201 });
    }

    if (d.kind === "CHECKOUT") {
      const req = await db.checkoutRequest.create({
        data: {
          admissionId: activeAdmission.id,
          requestedDate: new Date(`${d.requestedDate}T00:00:00Z`),
          reason: d.reason || null,
        },
      });
      return NextResponse.json({ request: req }, { status: 201 });
    }

    const visitor = await db.visitor.create({
      data: {
        admissionId: activeAdmission.id,
        name: d.data.name,
        relationship: d.data.relationship,
        phone: d.data.phone || null,
        purpose: d.data.purpose || null,
        status: VisitorStatus.REQUESTED,
      },
    });
    return NextResponse.json({ visitor }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

