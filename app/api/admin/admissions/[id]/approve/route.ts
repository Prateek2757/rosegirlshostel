import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  AdmissionStatus,
  BookingStatus,
  RoleCode,
  StudentStatus,
} from "@/src/generated/prisma/client";

const decisionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "REVIEW"]),
  bedId: z.string().uuid().optional(),
  agreedFee: z.coerce.number().positive().optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const identity = await requireApiAdmin([RoleCode.OWNER, RoleCode.MANAGER], "admissions.manage");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid admission decision." }, { status: 400 });
    }

    const d = parsed.data;
    const admission = await db.admission.findFirst({
      where: { id, branchId: identity.activeBranchId },
      include: { student: true },
    });

    if (!admission) {
      return NextResponse.json({ error: "Admission record not found." }, { status: 404 });
    }

    if (d.action === "REJECT") {
      await db.$transaction(async (tx) => {
        await tx.admission.update({
          where: { id: admission.id },
          data: { status: AdmissionStatus.REJECTED, notes: d.notes ?? admission.notes },
        });
        await tx.student.update({
          where: { id: admission.studentId },
          data: { status: StudentStatus.CANCELLED },
        });
      });

      await recordAuditLog({
        branchId: identity.activeBranchId,
        actorId: identity.profileId,
        action: "ADMISSION_REJECTED",
        entityType: "Admission",
        entityId: admission.id,
      });

      return NextResponse.json({ status: "REJECTED" });
    }

    if (d.action === "REVIEW") {
      await db.admission.update({
        where: { id: admission.id },
        data: { status: AdmissionStatus.REVIEW, notes: d.notes ?? admission.notes },
      });
      return NextResponse.json({ status: "REVIEW" });
    }

    if (!d.bedId) {
      return NextResponse.json(
        { error: "Select an available bed to approve and allocate." },
        { status: 400 },
      );
    }

    const agreedFee = d.agreedFee ?? Number(admission.agreedFee);
    if (!Number.isFinite(agreedFee) || agreedFee <= 0) {
      return NextResponse.json(
        { error: "Confirm a positive monthly fee before approving this application." },
        { status: 400 },
      );
    }

    const bedId = d.bedId;
    await db.$transaction(async (tx) => {
      // Lock the bed row to prevent concurrent double-allocation.
      const lockedBeds = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM hostel.beds WHERE id = ${bedId}::uuid FOR UPDATE
      `;
      if (lockedBeds.length === 0) {
        throw new Error("BED_NOT_FOUND");
      }

      const bed = await tx.bed.findUnique({
        where: { id: bedId },
        include: { room: { include: { floor: true } } },
      });
      if (!bed || !bed.enabled || bed.room.floor.branchId !== identity.activeBranchId) {
        throw new Error("BED_INVALID_BRANCH");
      }

      const existingAlloc = await tx.bedAllocation.findFirst({
        where: { bedId, endAt: null },
      });
      if (existingAlloc) {
        throw new Error("BED_ALREADY_OCCUPIED");
      }

      const now = new Date();
      const activeBlock = await tx.bedBlock.findFirst({
        where: { bedId, status: "ACTIVE", startAt: { lte: now }, endAt: { gt: now } },
      });
      if (activeBlock) {
        throw new Error("BED_MAINTENANCE_BLOCKED");
      }

      const existingStudentAlloc = await tx.bedAllocation.findFirst({
        where: { admissionId: admission.id, endAt: null },
      });
      if (existingStudentAlloc) {
        throw new Error("ADMISSION_ALREADY_ALLOCATED");
      }

      await tx.admission.update({
        where: { id: admission.id },
        data: {
          status: AdmissionStatus.ACTIVE,
          agreedFee: agreedFee.toFixed(2),
          notes: d.notes ?? admission.notes,
        },
      });

      await tx.bedAllocation.create({
        data: {
          admissionId: admission.id,
          bedId,
          startAt: now,
          reason: "Initial admission allocation",
        },
      });

      if (admission.bookingId) {
        await tx.booking.update({
          where: { id: admission.bookingId },
          data: { status: BookingStatus.CONFIRMED },
        });
      }

      await tx.student.update({
        where: { id: admission.studentId },
        data: { status: StudentStatus.ACTIVE },
      });

      if (admission.student.profileId) {
        const studentRole = await tx.role.findUnique({ where: { code: RoleCode.STUDENT } });
        if (studentRole) {
          await tx.userRole.upsert({
            where: {
              profileId_roleId_branchId: {
                profileId: admission.student.profileId,
                roleId: studentRole.id,
                branchId: identity.activeBranchId,
              },
            },
            update: {},
            create: {
              profileId: admission.student.profileId,
              roleId: studentRole.id,
              branchId: identity.activeBranchId,
            },
          });
        }
      }
    });

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: "ADMISSION_APPROVED_AND_ALLOCATED",
      entityType: "Admission",
      entityId: admission.id,
      metadata: { bedId },
    });

    return NextResponse.json({ status: "ACTIVE", bedId });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "BED_ALREADY_OCCUPIED") {
        return NextResponse.json({ error: "Selected bed is already occupied." }, { status: 409 });
      }
      if (err.message === "BED_MAINTENANCE_BLOCKED") {
        return NextResponse.json({ error: "Selected bed has an active maintenance block." }, { status: 409 });
      }
      if (err.message === "ADMISSION_ALREADY_ALLOCATED") {
        return NextResponse.json({ error: "This admission already has an active bed." }, { status: 409 });
      }
    }
    return apiErrorResponse(err);
  }
}

