import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  BedBlockStatus,
  BookingStatus,
  RoleCode,
  RoomStatus,
  RoomType,
} from "@/src/generated/prisma/client";

const ROOM_ROLES = [RoleCode.OWNER, RoleCode.MANAGER];

export async function GET() {
  try {
    const identity = await requireApiAdmin(
      [RoleCode.OWNER, RoleCode.MANAGER, RoleCode.WARDEN],
      "rooms.manage",
    );
    const now = new Date();
    const floors = await db.floor.findMany({
      where: { branchId: identity.activeBranchId },
      orderBy: { level: "asc" },
      include: {
        rooms: {
          orderBy: { roomNo: "asc" },
          include: {
            beds: {
              orderBy: { label: "asc" },
              include: {
                bedAllocations: {
                  where: { endAt: null },
                  include: {
                    admission: {
                      include: { student: { select: { id: true, legalName: true, phone: true } } },
                    },
                  },
                },
                bookings: {
                  where: {
                    status: { in: [BookingStatus.HELD, BookingStatus.CONFIRMED] },
                    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                  },
                  include: {
                    enquiry: { select: { id: true, name: true, phone: true } },
                    student: { select: { id: true, legalName: true } },
                  },
                },
                bedBlocks: {
                  where: { status: BedBlockStatus.ACTIVE, endAt: { gt: now } },
                },
              },
            },
          },
        },
      },
    });

    const feePlans = await db.feePlan.findMany({
      where: { branchId: identity.activeBranchId },
      orderBy: [{ roomType: "asc" }, { effectiveFrom: "desc" }],
    });

    return NextResponse.json({ floors, feePlans });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const roomActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_ROOM"),
    floorId: z.string().uuid(),
    roomNo: z.string().trim().min(1).max(20),
    type: z.nativeEnum(RoomType),
    capacity: z.coerce.number().int().min(1).max(8),
    attachedBath: z.boolean().default(false),
    balcony: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("CREATE_FLOOR"),
    label: z.string().trim().min(2).max(40),
    level: z.coerce.number().int().min(0).max(20),
  }),
  z.object({
    action: z.literal("HOLD_BED"),
    bedId: z.string().uuid(),
    enquiryId: z.string().uuid().optional(),
    startDate: z.string().min(4),
    holdHours: z.coerce.number().int().min(1).max(168).default(48),
  }),
  z.object({
    action: z.literal("BLOCK_BED"),
    bedId: z.string().uuid(),
    startAt: z.string().min(4),
    endAt: z.string().min(4),
    reason: z.string().trim().min(3).max(240),
  }),
  z.object({
    action: z.literal("TRANSFER_BED"),
    admissionId: z.string().uuid(),
    targetBedId: z.string().uuid(),
    reason: z.string().trim().min(3).max(240),
    newAgreedFee: z.coerce.number().positive().optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const identity = await requireApiAdmin(ROOM_ROLES, "rooms.manage");
    const body = await request.json();
    const parsed = roomActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid room operation.", issues: parsed.error.issues }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "CREATE_FLOOR") {
      const floor = await db.floor.create({
        data: { branchId: identity.activeBranchId, label: d.label, level: d.level },
      });
      return NextResponse.json({ floor }, { status: 201 });
    }

    if (d.action === "CREATE_ROOM") {
      const floor = await db.floor.findFirst({
        where: { id: d.floorId, branchId: identity.activeBranchId },
      });
      if (!floor) return NextResponse.json({ error: "Floor not found." }, { status: 404 });

      const room = await db.$transaction(async (tx) => {
        const created = await tx.room.create({
          data: {
            floorId: floor.id,
            roomNo: d.roomNo,
            type: d.type,
            capacity: d.capacity,
            attachedBath: d.attachedBath,
            balcony: d.balcony,
            status: RoomStatus.ACTIVE,
          },
        });
        for (let i = 1; i <= d.capacity; i++) {
          await tx.bed.create({
            data: {
              roomId: created.id,
              label: `${d.roomNo}-${String.fromCharCode(64 + i)}`,
              enabled: true,
            },
          });
        }
        return created;
      });
      return NextResponse.json({ room }, { status: 201 });
    }

    if (d.action === "HOLD_BED") {
      const expiresAt = new Date(Date.now() + d.holdHours * 60 * 60 * 1000);
      const booking = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM hostel.beds WHERE id = ${d.bedId}::uuid FOR UPDATE`;
        const openAlloc = await tx.bedAllocation.findFirst({ where: { bedId: d.bedId, endAt: null } });
        if (openAlloc) throw new Error("BED_OCCUPIED");

        const existingHold = await tx.booking.findFirst({
          where: {
            bedId: d.bedId,
            status: { in: [BookingStatus.HELD, BookingStatus.CONFIRMED] },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        });
        if (existingHold) throw new Error("BED_ALREADY_HELD");

        return tx.booking.create({
          data: {
            branchId: identity.activeBranchId,
            bedId: d.bedId,
            enquiryId: d.enquiryId ?? null,
            startDate: new Date(`${d.startDate}T00:00:00Z`),
            expiresAt,
            status: BookingStatus.HELD,
          },
        });
      });

      await recordAuditLog({
        branchId: identity.activeBranchId,
        actorId: identity.profileId,
        action: "BED_HELD",
        entityType: "Booking",
        entityId: booking.id,
      });

      return NextResponse.json({ booking }, { status: 201 });
    }

    if (d.action === "BLOCK_BED") {
      const startAt = new Date(d.startAt);
      const endAt = new Date(d.endAt);
      if (endAt <= startAt) {
        return NextResponse.json({ error: "Block end must be after start." }, { status: 400 });
      }
      const block = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM hostel.beds WHERE id = ${d.bedId}::uuid FOR UPDATE`;
        const openAlloc = await tx.bedAllocation.findFirst({ where: { bedId: d.bedId, endAt: null } });
        if (openAlloc) throw new Error("BED_OCCUPIED_CANNOT_BLOCK");

        return tx.bedBlock.create({
          data: {
            bedId: d.bedId,
            startAt,
            endAt,
            reason: d.reason,
            status: BedBlockStatus.ACTIVE,
          },
        });
      });

      await recordAuditLog({
        branchId: identity.activeBranchId,
        actorId: identity.profileId,
        action: "BED_BLOCKED",
        entityType: "BedBlock",
        entityId: block.id,
      });
      return NextResponse.json({ block }, { status: 201 });
    }

    // TRANSFER_BED
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM hostel.beds WHERE id = ${d.targetBedId}::uuid FOR UPDATE`;
      const targetOccupied = await tx.bedAllocation.findFirst({
        where: { bedId: d.targetBedId, endAt: null },
      });
      if (targetOccupied) throw new Error("TARGET_BED_OCCUPIED");

      const currentAlloc = await tx.bedAllocation.findFirst({
        where: { admissionId: d.admissionId, endAt: null },
      });
      const now = new Date();
      if (currentAlloc) {
        await tx.bedAllocation.update({
          where: { id: currentAlloc.id },
          data: { endAt: now, reason: d.reason },
        });
      }

      await tx.bedAllocation.create({
        data: {
          admissionId: d.admissionId,
          bedId: d.targetBedId,
          startAt: now,
          reason: d.reason,
        },
      });

      if (d.newAgreedFee) {
        await tx.admission.update({
          where: { id: d.admissionId },
          data: { agreedFee: d.newAgreedFee.toFixed(2) },
        });
      }
    });

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: "BED_TRANSFERRED",
      entityType: "Admission",
      entityId: d.admissionId,
      metadata: { targetBedId: d.targetBedId, reason: d.reason },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error) {
      if (
        err.message === "BED_OCCUPIED" ||
        err.message === "BED_ALREADY_HELD" ||
        err.message === "TARGET_BED_OCCUPIED" ||
        err.message === "BED_OCCUPIED_CANNOT_BLOCK"
      ) {
        return NextResponse.json({ error: err.message.replace(/_/g, " ") }, { status: 409 });
      }
    }
    return apiErrorResponse(err);
  }
}

const patchRoomSchema = z.object({
  kind: z.enum(["RELEASE_BLOCK", "CANCEL_BOOKING", "TOGGLE_BED"]),
  id: z.string().uuid(),
  enabled: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const identity = await requireApiAdmin(ROOM_ROLES, "rooms.manage");
    const body = await request.json();
    const parsed = patchRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.kind === "RELEASE_BLOCK") {
      await db.bedBlock.update({
        where: { id: d.id },
        data: { status: BedBlockStatus.RELEASED },
      });
    } else if (d.kind === "CANCEL_BOOKING") {
      await db.booking.update({
        where: { id: d.id },
        data: { status: BookingStatus.CANCELLED },
      });
    } else if (d.kind === "TOGGLE_BED") {
      await db.bed.update({
        where: { id: d.id },
        data: { enabled: d.enabled ?? true },
      });
    }

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: `ROOM_${d.kind}`,
      entityType: "RoomResource",
      entityId: d.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

