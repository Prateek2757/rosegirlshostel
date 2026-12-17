import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { provisionSupabaseAccount } from "@/src/lib/auth/provision";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { normalizeNepalPhone } from "@/src/lib/validation/schemas";
import {
  AdmissionStatus,
  GuardianLinkStatus,
  RoleCode,
  RoomType,
  StudentStatus,
} from "@/src/generated/prisma/client";

const ADMISSION_ROLES = [RoleCode.OWNER, RoleCode.MANAGER];

export async function GET() {
  try {
    const identity = await requireApiAdmin(ADMISSION_ROLES, "admissions.manage");
    const admissions = await db.admission.findMany({
      where: { branchId: identity.activeBranchId },
      orderBy: { createdAt: "desc" },
      include: {
        student: {
          include: {
            profile: { select: { email: true, mustChangePassword: true } },
            emergencyContacts: true,
            consents: { orderBy: { acceptedAt: "desc" }, take: 1 },
            studentGuardians: {
              include: {
                guardian: { select: { name: true, phone: true, email: true } },
              },
            },
          },
        },
        bedAllocations: {
          where: { endAt: null },
          include: { bed: { include: { room: { include: { floor: true } } } } },
        },
      },
    });
    return NextResponse.json({ admissions });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const createAdmissionSchema = z.object({
  legalName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().optional().or(z.literal("")),
  temporaryPassword: z.string().max(128).optional(),
  phone: z.string().trim().transform(normalizeNepalPhone),
  dob: z.string().trim().optional().or(z.literal("")),
  address: z.string().trim().min(3).max(300),
  institution: z.string().trim().min(2).max(150),
  course: z.string().trim().max(120).optional().or(z.literal("")),
  year: z.string().trim().max(40).optional().or(z.literal("")),
  dietary: z.string().trim().max(120).optional().or(z.literal("")),
  emergencyNotes: z.string().trim().max(300).optional().or(z.literal("")),
  preferredRoom: z.nativeEnum(RoomType).default(RoomType.DOUBLE),
  joiningDate: z.string().min(4),
  agreedFee: z.coerce.number().positive(),
  emergencyName: z.string().trim().min(2).max(120),
  emergencyRelationship: z.string().trim().min(2).max(60),
  emergencyPhone: z.string().trim().transform(normalizeNepalPhone),
  createGuardian: z.boolean().default(false),
  guardianName: z.string().trim().max(120).optional(),
  guardianRelationship: z.string().trim().max(60).optional(),
  guardianPhone: z.string().trim().optional(),
  guardianAddress: z.string().trim().max(250).optional(),
  guardianEmail: z.string().trim().email().optional().or(z.literal("")),
  guardianTemporaryPassword: z.string().max(128).optional(),
});

export async function POST(request: Request) {
  try {
    const identity = await requireApiAdmin(ADMISSION_ROLES, "admissions.manage");
    const origin = new URL(request.url).origin;
    const body = await request.json();
    const parsed = createAdmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid admission payload." },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const branchId = identity.activeBranchId;

    let studentProfileId: string | null = null;
    let studentVerificationSent = false;
    let studentVerificationError: string | undefined;

    if (d.email) {
      if (!d.temporaryPassword || d.temporaryPassword.length < 6) {
        return NextResponse.json(
          { error: "Temporary password (6+ chars) is required when student email is provided." },
          { status: 400 },
        );
      }
      const acc = await provisionSupabaseAccount({
        email: d.email,
        temporaryPassword: d.temporaryPassword,
        name: d.legalName,
        phone: d.phone,
        branchId,
        roleCode: RoleCode.STUDENT,
        mustChangePassword: true,
        requireEmailVerification: true,
        origin,
      });
      studentProfileId = acc.profile.id;
      studentVerificationSent = acc.verificationSent;
      studentVerificationError = acc.verificationError;
    }

    let guardianProfileId: string | null = null;
    let guardianVerificationSent = false;
    let guardianVerificationError: string | undefined;

    if (d.createGuardian) {
      if (
        !d.guardianName?.trim() ||
        !d.guardianEmail?.trim() ||
        !d.guardianTemporaryPassword ||
        d.guardianTemporaryPassword.length < 6
      ) {
        return NextResponse.json(
          {
            error:
              "Parent/Guardian name, valid email, and temporary password (6+ chars) are required.",
          },
          { status: 400 },
        );
      }
      const gAcc = await provisionSupabaseAccount({
        email: d.guardianEmail,
        temporaryPassword: d.guardianTemporaryPassword,
        name: d.guardianName,
        phone: d.guardianPhone ? normalizeNepalPhone(d.guardianPhone) : d.phone,
        branchId,
        roleCode: RoleCode.GUARDIAN,
        mustChangePassword: true,
        requireEmailVerification: true,
        origin,
      });
      guardianProfileId = gAcc.profile.id;
      guardianVerificationSent = gAcc.verificationSent;
      guardianVerificationError = gAcc.verificationError;
    }

    const created = await db.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          profileId: studentProfileId,
          branchId,
          legalName: d.legalName,
          phone: d.phone,
          dob: d.dob ? new Date(`${d.dob}T00:00:00Z`) : null,
          address: d.address,
          institution: d.institution,
          course: d.course || null,
          year: d.year || null,
          dietary: d.dietary || null,
          emergencyNotes: d.emergencyNotes || null,
          status: StudentStatus.ADMITTED,
        },
      });
      await tx.emergencyContact.create({
        data: {
          studentId: student.id,
          name: d.emergencyName,
          relationship: d.emergencyRelationship,
          phone: d.emergencyPhone,
        },
      });
      await tx.consent.create({
        data: {
          studentId: student.id,
          actorProfileId: identity.profileId,
          policyVersion: "v1.0",
          scope: "ADMISSION_AND_PRIVACY",
        },
      });

      if (guardianProfileId && d.guardianName) {
        const guardian = await tx.guardian.upsert({
          where: { profileId: guardianProfileId },
          update: {
            name: d.guardianName,
            phone: d.guardianPhone ? normalizeNepalPhone(d.guardianPhone) : d.phone,
            email: d.guardianEmail || null,
            address: d.guardianAddress || null,
          },
          create: {
            profileId: guardianProfileId,
            name: d.guardianName,
            phone: d.guardianPhone ? normalizeNepalPhone(d.guardianPhone) : d.phone,
            email: d.guardianEmail || null,
            address: d.guardianAddress || null,
          },
        });
        await tx.studentGuardian.create({
          data: {
            studentId: student.id,
            guardianId: guardian.id,
            relationship: d.guardianRelationship || "Parent",
            isFeePayer: true,
            billing: true,
            leave: true,
            notices: true,
            status: GuardianLinkStatus.ACTIVE,
            approvedAt: new Date(),
          },
        });
      }

      return tx.admission.create({
        data: {
          studentId: student.id,
          branchId,
          status: AdmissionStatus.SUBMITTED,
          preferredRoom: d.preferredRoom,
          joiningDate: new Date(`${d.joiningDate}T00:00:00Z`),
          agreedFee: d.agreedFee.toFixed(2),
          policyVersion: "v1.0",
        },
      });
    });

    await recordAuditLog({
      branchId,
      actorId: identity.profileId,
      action: "OFFLINE_ADMISSION_CREATED",
      entityType: "Admission",
      entityId: created.id,
    });

    return NextResponse.json(
      {
        admission: created,
        studentVerificationSent,
        studentVerificationError: studentVerificationError ?? null,
        guardianVerificationSent,
        guardianVerificationError: guardianVerificationError ?? null,
      },
      { status: 201 },
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
