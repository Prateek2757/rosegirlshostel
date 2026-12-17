import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  AdmissionStatus,
  AttendanceDirection,
  MealType,
  RequestStatus,
  RoleCode,
  StockMovementKind,
  VisitorStatus,
} from "@/src/generated/prisma/client";

const OPS_ROLES = [
  RoleCode.OWNER,
  RoleCode.MANAGER,
  RoleCode.WARDEN,
  RoleCode.KITCHEN_MAINTENANCE,
];

export async function GET() {
  try {
    const identity = await requireApiAdmin(OPS_ROLES);
    const branchId = identity.activeBranchId;

    const [
      leaveRequests,
      attendanceLogs,
      visitors,
      mealMenus,
      announcements,
      inventoryItems,
      activeAdmissions,
    ] = await Promise.all([
      db.leaveRequest.findMany({
        where: { admission: { branchId } },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          admission: { include: { student: { select: { legalName: true, phone: true } } } },
        },
      }),
      db.attendanceLog.findMany({
        where: { admission: { branchId } },
        orderBy: { occurredAt: "desc" },
        take: 50,
        include: {
          admission: { include: { student: { select: { legalName: true } } } },
          recorder: { select: { name: true } },
        },
      }),
      db.visitor.findMany({
        where: { admission: { branchId } },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          admission: { include: { student: { select: { legalName: true } } } },
        },
      }),
      db.mealMenu.findMany({
        where: { branchId },
        orderBy: [{ mealDate: "desc" }, { mealType: "asc" }],
        take: 40,
      }),
      db.announcement.findMany({
        where: { branchId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      db.inventoryItem.findMany({
        where: { branchId },
        orderBy: { name: "asc" },
        include: {
          movements: { orderBy: { occurredAt: "desc" }, take: 3 },
        },
      }),
      db.admission.findMany({
        where: { branchId, status: { in: [AdmissionStatus.ACTIVE, AdmissionStatus.APPROVED] } },
        include: { student: { select: { id: true, legalName: true } } },
      }),
    ]);

    return NextResponse.json({
      leaveRequests,
      attendanceLogs,
      visitors,
      mealMenus,
      announcements,
      inventoryItems,
      activeAdmissions,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const opsPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("LOG_ATTENDANCE"),
    admissionId: z.string().uuid(),
    direction: z.nativeEnum(AttendanceDirection),
    note: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("REGISTER_VISITOR"),
    admissionId: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    relationship: z.string().trim().max(60).optional(),
    phone: z.string().trim().max(30).optional(),
    purpose: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("UPSERT_MENU"),
    mealDate: z.string().min(4),
    mealType: z.nativeEnum(MealType),
    description: z.string().trim().min(3).max(400),
    published: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("CREATE_ANNOUNCEMENT"),
    audience: z.enum(["ALL", "STUDENTS", "GUARDIANS", "STAFF"]).default("ALL"),
    title: z.string().trim().min(3).max(140),
    body: z.string().trim().min(5).max(1500),
  }),
  z.object({
    action: z.literal("CREATE_INVENTORY_ITEM"),
    sku: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(120),
    unit: z.string().trim().min(1).max(30),
    reorderLevel: z.coerce.number().min(0).default(5),
    supplier: z.string().trim().max(120).optional(),
  }),
  z.object({
    action: z.literal("STOCK_MOVEMENT"),
    itemId: z.string().uuid(),
    kind: z.nativeEnum(StockMovementKind),
    quantity: z.coerce.number().positive(),
    note: z.string().trim().max(200).optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const identity = await requireApiAdmin(OPS_ROLES);
    const body = await request.json();
    const parsed = opsPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid operations payload." }, { status: 400 });
    }

    const d = parsed.data;
    const branchId = identity.activeBranchId;

    if (d.action === "LOG_ATTENDANCE") {
      const log = await db.attendanceLog.create({
        data: {
          admissionId: d.admissionId,
          direction: d.direction,
          recordedBy: identity.profileId,
          source: "ADMIN_DESK",
          note: d.note || null,
        },
      });
      return NextResponse.json({ log }, { status: 201 });
    }

    if (d.action === "REGISTER_VISITOR") {
      const visitor = await db.visitor.create({
        data: {
          admissionId: d.admissionId,
          name: d.name,
          relationship: d.relationship || null,
          phone: d.phone || null,
          purpose: d.purpose || null,
          checkIn: new Date(),
          status: VisitorStatus.CHECKED_IN,
        },
      });
      return NextResponse.json({ visitor }, { status: 201 });
    }

    if (d.action === "UPSERT_MENU") {
      const mealDate = new Date(`${d.mealDate}T00:00:00Z`);
      const menu = await db.mealMenu.upsert({
        where: {
          branchId_mealDate_mealType: {
            branchId,
            mealDate,
            mealType: d.mealType,
          },
        },
        update: { description: d.description, published: d.published },
        create: {
          branchId,
          mealDate,
          mealType: d.mealType,
          description: d.description,
          published: d.published,
        },
      });
      return NextResponse.json({ menu }, { status: 201 });
    }

    if (d.action === "CREATE_ANNOUNCEMENT") {
      const announcement = await db.announcement.create({
        data: {
          branchId,
          audience: d.audience,
          title: d.title,
          body: d.body,
          publishedAt: new Date(),
        },
      });
      return NextResponse.json({ announcement }, { status: 201 });
    }

    if (d.action === "CREATE_INVENTORY_ITEM") {
      const item = await db.inventoryItem.create({
        data: {
          branchId,
          sku: d.sku.toUpperCase(),
          name: d.name,
          unit: d.unit,
          reorderLevel: d.reorderLevel.toFixed(2),
          supplier: d.supplier || null,
        },
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    // STOCK_MOVEMENT
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM hostel.inventory_items WHERE id = ${d.itemId}::uuid FOR UPDATE`;
      const item = await tx.inventoryItem.findFirst({
        where: { id: d.itemId, branchId },
      });
      if (!item) throw new Error("ITEM_NOT_FOUND");

      const current = Number(item.currentQty.toString());
      const delta = d.kind === StockMovementKind.ISSUE ? -d.quantity : d.quantity;
      const next = Math.max(0, current + delta);

      await tx.stockMovement.create({
        data: {
          itemId: item.id,
          kind: d.kind,
          quantity: delta.toFixed(2),
          note: d.note || null,
          actorId: identity.profileId,
        },
      });

      await tx.inventoryItem.update({
        where: { id: item.id },
        data: { currentQty: next.toFixed(2) },
      });
    });

    await recordAuditLog({
      branchId,
      actorId: identity.profileId,
      action: "STOCK_MOVEMENT",
      entityType: "InventoryItem",
      entityId: d.itemId,
      metadata: { kind: d.kind, quantity: d.quantity },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const opsPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("DECIDE_LEAVE"),
    leaveId: z.string().uuid(),
    status: z.enum(["APPROVED", "REJECTED"]),
  }),
  z.object({
    action: z.literal("UPDATE_VISITOR"),
    visitorId: z.string().uuid(),
    status: z.nativeEnum(VisitorStatus),
  }),
]);

export async function PATCH(request: Request) {
  try {
    const identity = await requireApiAdmin([RoleCode.OWNER, RoleCode.MANAGER, RoleCode.WARDEN]);
    const body = await request.json();
    const parsed = opsPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "DECIDE_LEAVE") {
      await db.leaveRequest.update({
        where: { id: d.leaveId },
        data: {
          status: d.status as RequestStatus,
          decidedBy: identity.profileId,
          decidedAt: new Date(),
        },
      });
      await recordAuditLog({
        branchId: identity.activeBranchId,
        actorId: identity.profileId,
        action: `LEAVE_${d.status}`,
        entityType: "LeaveRequest",
        entityId: d.leaveId,
      });
    } else {
      await db.visitor.update({
        where: { id: d.visitorId },
        data: {
          status: d.status,
          checkIn: d.status === VisitorStatus.CHECKED_IN ? new Date() : undefined,
          checkOut: d.status === VisitorStatus.CHECKED_OUT ? new Date() : undefined,
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

