import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { mapRoomSlugToType, normalizeNepalPhone } from "@/src/lib/validation/schemas";
import {
  EnquirySource,
  EnquiryStatus,
  RoleCode,
  VisitStatus,
} from "@/src/generated/prisma/client";

const ADMIN_CRM_ROLES = [RoleCode.OWNER, RoleCode.MANAGER, RoleCode.WARDEN];

export async function GET() {
  try {
    const identity = await requireApiAdmin(ADMIN_CRM_ROLES, "enquiries.manage");
    const enquiries = await db.enquiry.findMany({
      where: { branchId: identity.activeBranchId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        owner: { select: { id: true, name: true } },
        leadActivities: {
          orderBy: { occurredAt: "desc" },
          take: 5,
          include: { actor: { select: { name: true } } },
        },
        visits: {
          orderBy: { startsAt: "desc" },
        },
      },
    });
    return NextResponse.json({ enquiries });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const createEnquiryAdminSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().transform(normalizeNepalPhone).refine((v) => /^\+?\d{8,15}$/.test(v)),
  email: z.string().trim().email().optional().or(z.literal("")),
  college: z.string().trim().max(150).optional(),
  room: z.string().optional(),
  moveInDate: z.string().optional(),
  source: z.nativeEnum(EnquirySource).default(EnquirySource.WALK_IN),
  message: z.string().trim().max(1000).optional(),
});

export async function POST(request: Request) {
  try {
    const identity = await requireApiAdmin(ADMIN_CRM_ROLES, "enquiries.manage");
    const body = await request.json();
    const parsed = createEnquiryAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid lead fields.", issues: parsed.error.issues }, { status: 400 });
    }

    const d = parsed.data;
    const enquiry = await db.$transaction(async (tx) => {
      const created = await tx.enquiry.create({
        data: {
          branchId: identity.activeBranchId,
          name: d.name,
          phone: d.phone,
          email: d.email || null,
          college: d.college || null,
          roomType: mapRoomSlugToType(d.room),
          moveIn: d.moveInDate ? new Date(`${d.moveInDate}T00:00:00Z`) : null,
          message: d.message || null,
          source: d.source,
          status: EnquiryStatus.NEW,
          ownerId: identity.profileId,
        },
      });
      await tx.leadActivity.create({
        data: {
          enquiryId: created.id,
          actorId: identity.profileId,
          kind: "LEAD_CREATED",
          note: `Added by ${identity.name} (${d.source}).`,
        },
      });
      return created;
    });

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: "ADMIN_ENQUIRY_CREATED",
      entityType: "Enquiry",
      entityId: enquiry.id,
    });

    return NextResponse.json({ enquiry }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const patchEnquirySchema = z.object({
  enquiryId: z.string().uuid(),
  status: z.nativeEnum(EnquiryStatus).optional(),
  nextFollowup: z.string().nullable().optional(),
  note: z.string().trim().max(500).optional(),
  visitId: z.string().uuid().optional(),
  visitStatus: z.nativeEnum(VisitStatus).optional(),
  scheduleVisitAt: z.string().optional(),
});

export async function PATCH(request: Request) {
  try {
    const identity = await requireApiAdmin(ADMIN_CRM_ROLES, "enquiries.manage");
    const body = await request.json();
    const parsed = patchEnquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const d = parsed.data;
    const existing = await db.enquiry.findFirst({
      where: { id: d.enquiryId, branchId: identity.activeBranchId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      if (d.status || d.nextFollowup !== undefined) {
        await tx.enquiry.update({
          where: { id: existing.id },
          data: {
            status: d.status ?? existing.status,
            nextFollowup:
              d.nextFollowup === null
                ? null
                : d.nextFollowup
                  ? new Date(d.nextFollowup)
                  : existing.nextFollowup,
            ownerId: existing.ownerId ?? identity.profileId,
          },
        });
      }

      if (d.note) {
        await tx.leadActivity.create({
          data: {
            enquiryId: existing.id,
            actorId: identity.profileId,
            kind: d.status ? `STATUS_${d.status}` : "NOTE",
            note: d.note,
          },
        });
      }

      if (d.visitId && d.visitStatus) {
        await tx.visit.update({
          where: { id: d.visitId },
          data: { status: d.visitStatus, assignedTo: identity.profileId },
        });
      }

      if (d.scheduleVisitAt) {
        const startsAt = new Date(d.scheduleVisitAt);
        const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
        await tx.visit.create({
          data: {
            enquiryId: existing.id,
            startsAt,
            endsAt,
            status: VisitStatus.SCHEDULED,
            assignedTo: identity.profileId,
          },
        });
        await tx.enquiry.update({
          where: { id: existing.id },
          data: { status: EnquiryStatus.VISIT_BOOKED },
        });
      }
    });

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: "ENQUIRY_UPDATED",
      entityType: "Enquiry",
      entityId: existing.id,
      metadata: { status: d.status, visitStatus: d.visitStatus },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

