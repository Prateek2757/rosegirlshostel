import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  ComplaintPriority,
  ComplaintStatus,
  RoleCode,
} from "@/src/generated/prisma/client";

const TICKET_ROLES = [
  RoleCode.OWNER,
  RoleCode.MANAGER,
  RoleCode.WARDEN,
  RoleCode.KITCHEN_MAINTENANCE,
];

export async function GET() {
  try {
    const identity = await requireApiAdmin(TICKET_ROLES, "complaints.manage");
    const whereClause = identity.roles.includes(RoleCode.KITCHEN_MAINTENANCE) &&
      !identity.roles.some((r) =>
        ([RoleCode.OWNER, RoleCode.MANAGER, RoleCode.WARDEN] as RoleCode[]).includes(r),
      )
      ? {
          admission: { branchId: identity.activeBranchId },
          OR: [{ assignedTo: identity.profileId }, { category: "MAINTENANCE" as const }],
        }
      : { admission: { branchId: identity.activeBranchId } };

    const [complaints, staffProfiles] = await Promise.all([
      db.complaint.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        include: {
          assignee: { select: { id: true, name: true } },
          admission: {
            include: {
              student: { select: { legalName: true, phone: true } },
              bedAllocations: {
                where: { endAt: null },
                include: { bed: { include: { room: true } } },
              },
            },
          },
          events: {
            orderBy: { occurredAt: "desc" },
            include: { actor: { select: { name: true } } },
          },
        },
      }),
      db.staff.findMany({
        where: { branchId: identity.activeBranchId, status: "ACTIVE" },
        include: { profile: { select: { id: true, name: true } } },
      }),
    ]);

    return NextResponse.json({ complaints, staffProfiles });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const patchComplaintSchema = z.object({
  complaintId: z.string().uuid(),
  status: z.nativeEnum(ComplaintStatus).optional(),
  priority: z.nativeEnum(ComplaintPriority).optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  message: z.string().trim().max(500).optional(),
});

export async function PATCH(request: Request) {
  try {
    const identity = await requireApiAdmin(TICKET_ROLES, "complaints.manage");
    const body = await request.json();
    const parsed = patchComplaintSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid complaint update." }, { status: 400 });
    }

    const d = parsed.data;
    const existing = await db.complaint.findFirst({
      where: {
        id: d.complaintId,
        admission: { branchId: identity.activeBranchId },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    }

    const nextStatus = d.status ?? existing.status;

    await db.$transaction(async (tx) => {
      await tx.complaint.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          priority: d.priority ?? existing.priority,
          assignedTo: d.assignedTo === undefined ? existing.assignedTo : d.assignedTo,
        },
      });
      await tx.complaintEvent.create({
        data: {
          complaintId: existing.id,
          actorId: identity.profileId,
          status: nextStatus,
          message: d.message || `Ticket updated to ${nextStatus}.`,
        },
      });
    });

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: "COMPLAINT_UPDATED",
      entityType: "Complaint",
      entityId: existing.id,
      metadata: { status: nextStatus },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

