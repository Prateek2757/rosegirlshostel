import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  DiscountType,
  PayrollStatus,
  RoleCode,
  RoomType,
  StaffStatus,
} from "@/src/generated/prisma/client";

const SETTINGS_ROLES = [RoleCode.OWNER, RoleCode.MANAGER, RoleCode.ACCOUNTANT];

export async function GET() {
  try {
    const identity = await requireApiAdmin(SETTINGS_ROLES);
    const branchId = identity.activeBranchId;
    const isOwner = identity.roles.includes(RoleCode.OWNER);

    const [staff, payroll, userRoles, feePlans, offers, auditLogs, profiles] =
      await Promise.all([
        db.staff.findMany({
          where: { branchId },
          include: {
            profile: { select: { id: true, name: true, email: true, phone: true } },
            attendance: { orderBy: { workDate: "desc" }, take: 5 },
          },
        }),
        isOwner || identity.roles.includes(RoleCode.ACCOUNTANT)
          ? db.payroll.findMany({
              where: { staff: { branchId } },
              orderBy: { createdAt: "desc" },
              take: 30,
              include: { staff: { include: { profile: { select: { name: true } } } } },
            })
          : Promise.resolve([]),
        db.userRole.findMany({
          where: { branchId },
          include: {
            profile: { select: { id: true, name: true, email: true, status: true } },
            role: true,
          },
        }),
        db.feePlan.findMany({
          where: { branchId },
          orderBy: [{ roomType: "asc" }, { effectiveFrom: "desc" }],
        }),
        db.offer.findMany({
          where: { branchId },
          orderBy: { createdAt: "desc" },
        }),
        db.auditLog.findMany({
          where: { branchId },
          orderBy: { occurredAt: "desc" },
          take: 50,
          include: { actor: { select: { name: true } } },
        }),
        db.profile.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
          select: { id: true, name: true, email: true },
        }),
      ]);

    return NextResponse.json({
      staff,
      payroll,
      userRoles,
      feePlans,
      offers,
      auditLogs,
      profiles,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const settingsPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ASSIGN_ROLE"),
    profileId: z.string().uuid(),
    roleCode: z.nativeEnum(RoleCode),
  }),
  z.object({
    action: z.literal("ADD_STAFF"),
    profileId: z.string().uuid(),
    title: z.string().trim().min(2).max(80),
    joiningDate: z.string().min(4),
    baseSalary: z.coerce.number().min(0),
  }),
  z.object({
    action: z.literal("CREATE_PAYROLL"),
    staffId: z.string().uuid(),
    period: z.string().trim().min(4).max(20),
    gross: z.coerce.number().positive(),
    deductions: z.coerce.number().min(0).default(0),
  }),
  z.object({
    action: z.literal("UPSERT_FEE_PLAN"),
    roomType: z.nativeEnum(RoomType),
    monthlyFee: z.coerce.number().positive(),
    depositAmount: z.coerce.number().min(0),
    effectiveFrom: z.string().min(4),
  }),
  z.object({
    action: z.literal("CREATE_OFFER"),
    title: z.string().trim().min(3).max(120),
    discountType: z.nativeEnum(DiscountType),
    value: z.coerce.number().positive(),
    startsAt: z.string().min(4),
    endsAt: z.string().min(4),
    redemptionCap: z.coerce.number().int().positive().optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const identity = await requireApiAdmin([RoleCode.OWNER, RoleCode.ACCOUNTANT, RoleCode.MANAGER]);
    const body = await request.json();
    const parsed = settingsPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settings request." }, { status: 400 });
    }

    const d = parsed.data;
    const branchId = identity.activeBranchId;

    if (d.action === "ASSIGN_ROLE") {
      if (!identity.roles.includes(RoleCode.OWNER)) {
        return NextResponse.json({ error: "Only OWNER can assign staff roles." }, { status: 403 });
      }
      const role = await db.role.findUnique({ where: { code: d.roleCode } });
      if (!role) return NextResponse.json({ error: "Role not found." }, { status: 404 });

      await db.userRole.upsert({
        where: {
          profileId_roleId_branchId: {
            profileId: d.profileId,
            roleId: role.id,
            branchId,
          },
        },
        update: {},
        create: { profileId: d.profileId, roleId: role.id, branchId },
      });

      await recordAuditLog({
        branchId,
        actorId: identity.profileId,
        action: "ROLE_ASSIGNED",
        entityType: "UserRole",
        entityId: d.profileId,
        metadata: { roleCode: d.roleCode },
      });
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (d.action === "ADD_STAFF") {
      const staff = await db.staff.upsert({
        where: { profileId_branchId: { profileId: d.profileId, branchId } },
        update: {
          title: d.title,
          baseSalary: d.baseSalary.toFixed(2),
          status: StaffStatus.ACTIVE,
        },
        create: {
          profileId: d.profileId,
          branchId,
          title: d.title,
          joiningDate: new Date(`${d.joiningDate}T00:00:00Z`),
          baseSalary: d.baseSalary.toFixed(2),
          status: StaffStatus.ACTIVE,
        },
      });
      return NextResponse.json({ staff }, { status: 201 });
    }

    if (d.action === "CREATE_PAYROLL") {
      if (!identity.roles.includes(RoleCode.OWNER) && !identity.roles.includes(RoleCode.ACCOUNTANT)) {
        return NextResponse.json({ error: "Owner or Accountant role required." }, { status: 403 });
      }
      const payroll = await db.payroll.create({
        data: {
          staffId: d.staffId,
          period: d.period,
          gross: d.gross.toFixed(2),
          deductions: d.deductions.toFixed(2),
          status: PayrollStatus.APPROVED,
        },
      });
      return NextResponse.json({ payroll }, { status: 201 });
    }

    if (d.action === "UPSERT_FEE_PLAN") {
      const plan = await db.feePlan.create({
        data: {
          branchId,
          roomType: d.roomType,
          monthlyFee: d.monthlyFee.toFixed(2),
          depositAmount: d.depositAmount.toFixed(2),
          effectiveFrom: new Date(`${d.effectiveFrom}T00:00:00Z`),
        },
      });
      return NextResponse.json({ plan }, { status: 201 });
    }

    const offer = await db.offer.create({
      data: {
        branchId,
        title: d.title,
        discountType: d.discountType,
        value: d.value.toFixed(2),
        startsAt: new Date(d.startsAt),
        endsAt: new Date(d.endsAt),
        redemptionCap: d.redemptionCap ?? null,
        active: true,
      },
    });
    return NextResponse.json({ offer }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const patchSettingsSchema = z.object({
  action: z.enum(["REVOKE_ROLE", "MARK_PAYROLL_PAID", "TOGGLE_OFFER"]),
  id: z.string().uuid(),
  active: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const identity = await requireApiAdmin([RoleCode.OWNER, RoleCode.ACCOUNTANT]);
    const body = await request.json();
    const parsed = patchSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settings update." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "REVOKE_ROLE") {
      if (!identity.roles.includes(RoleCode.OWNER)) {
        return NextResponse.json({ error: "Only OWNER can revoke roles." }, { status: 403 });
      }
      await db.userRole.delete({ where: { id: d.id } });
    } else if (d.action === "MARK_PAYROLL_PAID") {
      await db.payroll.update({
        where: { id: d.id },
        data: { status: PayrollStatus.PAID },
      });
    } else if (d.action === "TOGGLE_OFFER") {
      await db.offer.update({
        where: { id: d.id },
        data: { active: d.active ?? false },
      });
    }

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: d.action,
      entityType: "Settings",
      entityId: d.id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

