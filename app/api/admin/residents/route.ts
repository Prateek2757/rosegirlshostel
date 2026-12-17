import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import {
  getAuthVerificationMap,
  provisionSupabaseAccount,
  resetUserTemporaryPassword,
  sendEmailVerificationOtpAndLink,
} from "@/src/lib/auth/provision";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { normalizeNepalPhone } from "@/src/lib/validation/schemas";
import {
  AdmissionStatus,
  GuardianLinkStatus,
  RequestStatus,
  RoleCode,
  RoomType,
  StudentStatus,
} from "@/src/generated/prisma/client";

const RESIDENT_ROLES = [RoleCode.OWNER, RoleCode.MANAGER, RoleCode.WARDEN];

export async function GET() {
  try {
    const identity = await requireApiAdmin(RESIDENT_ROLES, "residents.manage");
    const [rawStudents, freeBeds, verificationMap] = await Promise.all([
      db.student.findMany({
        where: { branchId: identity.activeBranchId },
        orderBy: { createdAt: "desc" },
        include: {
          profile: {
            select: {
              id: true,
              authUserId: true,
              email: true,
              status: true,
              mustChangePassword: true,
            },
          },
          emergencyContacts: true,
          studentGuardians: {
            include: {
              guardian: {
                include: {
                  profile: {
                    select: {
                      id: true,
                      authUserId: true,
                      email: true,
                      mustChangePassword: true,
                    },
                  },
                },
              },
            },
          },
          guardianInvites: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
          admissions: {
            orderBy: { createdAt: "desc" },
            take: 2,
            include: {
              bedAllocations: {
                where: { endAt: null },
                include: { bed: { include: { room: true } } },
              },
              roomChangeRequests: { where: { status: RequestStatus.PENDING } },
              checkoutRequests: { where: { status: RequestStatus.PENDING } },
            },
          },
        },
      }),
      db.bed.findMany({
        where: {
          enabled: true,
          room: { status: "ACTIVE", floor: { branchId: identity.activeBranchId } },
          bedAllocations: { none: { endAt: null } },
        },
        include: { room: true },
        orderBy: { label: "asc" },
      }),
      getAuthVerificationMap(),
    ]);

    const students = rawStudents.map((s) => ({
      ...s,
      profile: s.profile
        ? {
            id: s.profile.id,
            email: s.profile.email,
            status: s.profile.status,
            mustChangePassword: s.profile.mustChangePassword,
            emailVerified: verificationMap.get(s.profile.authUserId) ?? false,
          }
        : null,
      studentGuardians: s.studentGuardians.map((sg) => ({
        ...sg,
        guardian: {
          ...sg.guardian,
          profile: sg.guardian.profile
            ? {
                id: sg.guardian.profile.id,
                email: sg.guardian.profile.email,
                mustChangePassword: sg.guardian.profile.mustChangePassword,
                emailVerified: verificationMap.get(sg.guardian.profile.authUserId) ?? false,
              }
            : null,
        },
      })),
    }));

    return NextResponse.json({ students, freeBeds });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const residentPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_STUDENT_WITH_ACCOUNT"),
    legalName: z.string().trim().min(2).max(120),
    email: z.string().trim().email(),
    temporaryPassword: z.string().min(6).max(128),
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
    bedId: z.string().uuid().optional().or(z.literal("")),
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
    guardianBilling: z.boolean().default(true),
    guardianLeave: z.boolean().default(true),
    guardianNotices: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("PROVISION_STUDENT_LOGIN"),
    studentId: z.string().uuid(),
    email: z.string().trim().email(),
    temporaryPassword: z.string().min(6).max(128),
  }),
  z.object({
    action: z.literal("CREATE_GUARDIAN_ACCOUNT"),
    studentId: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    relationship: z.string().trim().min(2).max(60),
    phone: z.string().trim().transform(normalizeNepalPhone),
    address: z.string().trim().max(250).optional(),
    email: z.string().trim().email(),
    temporaryPassword: z.string().min(6).max(128),
    billing: z.boolean().default(true),
    leave: z.boolean().default(true),
    notices: z.boolean().default(true),
    isFeePayer: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("RESEND_VERIFICATION"),
    email: z.string().trim().email(),
  }),
  z.object({
    action: z.literal("RESET_TEMP_PASSWORD"),
    profileId: z.string().uuid(),
    temporaryPassword: z.string().min(6).max(128),
  }),
  z.object({
    action: z.literal("INVITE_GUARDIAN"),
    studentId: z.string().uuid(),
    relationship: z.string().trim().min(2).max(60),
    invitedContact: z.string().trim().min(5).max(120),
    billing: z.boolean().default(true),
    leave: z.boolean().default(true),
    notices: z.boolean().default(true),
  }),
]);

export async function POST(request: Request) {
  try {
    const identity = await requireApiAdmin(
      [RoleCode.OWNER, RoleCode.MANAGER],
      "residents.manage",
    );
    const origin = new URL(request.url).origin;
    const body = await request.json();
    const parsed = residentPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request fields." },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const branchId = identity.activeBranchId;

    if (d.action === "RESEND_VERIFICATION") {
      const sent = await sendEmailVerificationOtpAndLink({
        email: d.email,
        origin,
      });
      if (!sent.sent) {
        return NextResponse.json(
          { error: sent.error ?? "Failed to resend verification email." },
          { status: 400 },
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (d.action === "CREATE_STUDENT_WITH_ACCOUNT") {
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
      }

      const studentAcc = await provisionSupabaseAccount({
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

      let guardianAcc: Awaited<ReturnType<typeof provisionSupabaseAccount>> | null = null;
      if (d.createGuardian && d.guardianEmail && d.guardianTemporaryPassword && d.guardianName) {
        guardianAcc = await provisionSupabaseAccount({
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
      }

      const result = await db.$transaction(async (tx) => {
        const hasBed = Boolean(d.bedId);
        if (d.bedId) {
          await tx.$queryRaw`SELECT id FROM hostel.beds WHERE id = ${d.bedId}::uuid FOR UPDATE`;
          const occupied = await tx.bedAllocation.findFirst({
            where: { bedId: d.bedId, endAt: null },
          });
          if (occupied) throw new Error("BED_OCCUPIED");
        }

        const student = await tx.student.create({
          data: {
            profileId: studentAcc.profile.id,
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
            status: hasBed ? StudentStatus.ACTIVE : StudentStatus.ADMITTED,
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

        const admission = await tx.admission.create({
          data: {
            studentId: student.id,
            branchId,
            status: hasBed ? AdmissionStatus.ACTIVE : AdmissionStatus.APPROVED,
            preferredRoom: d.preferredRoom,
            joiningDate: new Date(`${d.joiningDate}T00:00:00Z`),
            agreedFee: d.agreedFee.toFixed(2),
            policyVersion: "v1.0",
          },
        });

        if (d.bedId) {
          await tx.bedAllocation.create({
            data: {
              admissionId: admission.id,
              bedId: d.bedId,
              startAt: new Date(),
              reason: "Allocated at student admission",
            },
          });
        }

        if (guardianAcc && d.guardianName) {
          const guardian = await tx.guardian.upsert({
            where: { profileId: guardianAcc.profile.id },
            update: {
              name: d.guardianName,
              phone: d.guardianPhone ? normalizeNepalPhone(d.guardianPhone) : d.phone,
              email: d.guardianEmail || null,
              address: d.guardianAddress || null,
            },
            create: {
              profileId: guardianAcc.profile.id,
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
              isFeePayer: d.guardianBilling,
              billing: d.guardianBilling,
              leave: d.guardianLeave,
              notices: d.guardianNotices,
              status: GuardianLinkStatus.ACTIVE,
              approvedAt: new Date(),
            },
          });
        }

        return { student, admission };
      });

      await recordAuditLog({
        branchId,
        actorId: identity.profileId,
        action: "ADMIN_CREATED_STUDENT_AND_ACCOUNTS",
        entityType: "Student",
        entityId: result.student.id,
        metadata: {
          hasBed: Boolean(d.bedId),
          createdGuardian: d.createGuardian,
          studentVerificationSent: studentAcc.verificationSent,
          guardianVerificationSent: guardianAcc?.verificationSent ?? false,
        },
      });

      return NextResponse.json(
        {
          studentId: result.student.id,
          studentEmail: d.email,
          studentVerificationSent: studentAcc.verificationSent,
          studentVerificationError: studentAcc.verificationError ?? null,
          guardianEmail: d.createGuardian ? d.guardianEmail : null,
          guardianVerificationSent: guardianAcc?.verificationSent ?? false,
          guardianVerificationError: guardianAcc?.verificationError ?? null,
        },
        { status: 201 },
      );
    }

    if (d.action === "PROVISION_STUDENT_LOGIN") {
      const student = await db.student.findFirst({
        where: { id: d.studentId, branchId },
      });
      if (!student) {
        return NextResponse.json({ error: "Student not found." }, { status: 404 });
      }
      if (student.profileId) {
        return NextResponse.json(
          { error: "This student already has a login account. Use Reset Password instead." },
          { status: 409 },
        );
      }

      const acc = await provisionSupabaseAccount({
        email: d.email,
        temporaryPassword: d.temporaryPassword,
        name: student.legalName,
        phone: student.phone,
        branchId,
        roleCode: RoleCode.STUDENT,
        mustChangePassword: true,
        requireEmailVerification: true,
        origin,
      });

      await db.student.update({
        where: { id: student.id },
        data: { profileId: acc.profile.id },
      });

      await recordAuditLog({
        branchId,
        actorId: identity.profileId,
        action: "STUDENT_LOGIN_PROVISIONED",
        entityType: "Student",
        entityId: student.id,
      });

      return NextResponse.json(
        {
          ok: true,
          email: d.email,
          verificationSent: acc.verificationSent,
          verificationError: acc.verificationError ?? null,
        },
        { status: 201 },
      );
    }

    if (d.action === "CREATE_GUARDIAN_ACCOUNT") {
      const student = await db.student.findFirst({
        where: { id: d.studentId, branchId },
      });
      if (!student) {
        return NextResponse.json({ error: "Student not found." }, { status: 404 });
      }

      const acc = await provisionSupabaseAccount({
        email: d.email,
        temporaryPassword: d.temporaryPassword,
        name: d.name,
        phone: d.phone,
        branchId,
        roleCode: RoleCode.GUARDIAN,
        mustChangePassword: true,
        requireEmailVerification: true,
        origin,
      });

      const link = await db.$transaction(async (tx) => {
        const guardian = await tx.guardian.upsert({
          where: { profileId: acc.profile.id },
          update: {
            name: d.name,
            phone: d.phone,
            email: d.email,
            address: d.address || undefined,
          },
          create: {
            profileId: acc.profile.id,
            name: d.name,
            phone: d.phone,
            email: d.email,
            address: d.address || null,
          },
        });

        return tx.studentGuardian.upsert({
          where: {
            studentId_guardianId: { studentId: student.id, guardianId: guardian.id },
          },
          update: {
            relationship: d.relationship,
            isFeePayer: d.isFeePayer,
            billing: d.billing,
            leave: d.leave,
            notices: d.notices,
            status: GuardianLinkStatus.ACTIVE,
            approvedAt: new Date(),
            revokedAt: null,
          },
          create: {
            studentId: student.id,
            guardianId: guardian.id,
            relationship: d.relationship,
            isFeePayer: d.isFeePayer,
            billing: d.billing,
            leave: d.leave,
            notices: d.notices,
            status: GuardianLinkStatus.ACTIVE,
            approvedAt: new Date(),
          },
        });
      });

      await recordAuditLog({
        branchId,
        actorId: identity.profileId,
        action: "GUARDIAN_ACCOUNT_PROVISIONED",
        entityType: "StudentGuardian",
        entityId: link.id,
        metadata: { studentId: student.id },
      });

      return NextResponse.json(
        {
          ok: true,
          linkId: link.id,
          email: d.email,
          verificationSent: acc.verificationSent,
          verificationError: acc.verificationError ?? null,
        },
        { status: 201 },
      );
    }

    if (d.action === "RESET_TEMP_PASSWORD") {
      const profile = await resetUserTemporaryPassword({
        profileId: d.profileId,
        temporaryPassword: d.temporaryPassword,
      });

      await recordAuditLog({
        branchId,
        actorId: identity.profileId,
        action: "TEMP_PASSWORD_RESET_BY_ADMIN",
        entityType: "Profile",
        entityId: profile.id,
      });

      return NextResponse.json({ ok: true, email: profile.email });
    }

    const student = await db.student.findFirst({
      where: { id: d.studentId, branchId },
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const rawToken = randomBytes(24).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const invite = await db.guardianInvite.create({
      data: {
        studentId: student.id,
        tokenHash,
        relationship: d.relationship,
        invitedContact: d.invitedContact,
        billing: d.billing,
        leave: d.leave,
        notices: d.notices,
        expiresAt,
      },
    });

    return NextResponse.json(
      {
        inviteId: invite.id,
        invitePath: `/guardian/accept?token=${rawToken}`,
        expiresAt: invite.expiresAt,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof Error && err.message === "BED_OCCUPIED") {
      return NextResponse.json({ error: "Selected bed is already occupied." }, { status: 409 });
    }
    return apiErrorResponse(err);
  }
}

const patchResidentSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("UPDATE_GUARDIAN_LINK"),
    linkId: z.string().uuid(),
    billing: z.boolean().optional(),
    leave: z.boolean().optional(),
    notices: z.boolean().optional(),
    revoke: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("CHECKOUT_ADMISSION"),
    admissionId: z.string().uuid(),
    leavingDate: z.string().min(4),
  }),
  z.object({
    action: z.literal("DECIDE_ROOM_CHANGE"),
    requestId: z.string().uuid(),
    status: z.enum(["APPROVED", "REJECTED"]),
  }),
  z.object({
    action: z.literal("DECIDE_CHECKOUT_REQUEST"),
    requestId: z.string().uuid(),
    status: z.enum(["APPROVED", "REJECTED"]),
  }),
]);

export async function PATCH(request: Request) {
  try {
    const identity = await requireApiAdmin(RESIDENT_ROLES, "residents.manage");
    const body = await request.json();
    const parsed = patchResidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid resident action." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "UPDATE_GUARDIAN_LINK") {
      await db.studentGuardian.update({
        where: { id: d.linkId },
        data: {
          billing: d.billing,
          leave: d.leave,
          notices: d.notices,
          status: d.revoke ? GuardianLinkStatus.REVOKED : undefined,
          revokedAt: d.revoke ? new Date() : undefined,
        },
      });
    } else if (d.action === "CHECKOUT_ADMISSION") {
      await db.$transaction(async (tx) => {
        const adm = await tx.admission.findFirst({
          where: { id: d.admissionId, branchId: identity.activeBranchId },
        });
        if (!adm) throw new Error("ADMISSION_NOT_FOUND");

        const leaving = new Date(`${d.leavingDate}T00:00:00Z`);
        await tx.admission.update({
          where: { id: adm.id },
          data: { status: AdmissionStatus.CHECKED_OUT, leavingDate: leaving },
        });
        await tx.bedAllocation.updateMany({
          where: { admissionId: adm.id, endAt: null },
          data: { endAt: new Date(), reason: "Resident checkout completed" },
        });
        await tx.student.update({
          where: { id: adm.studentId },
          data: { status: StudentStatus.CHECKED_OUT },
        });
      });
    } else if (d.action === "DECIDE_ROOM_CHANGE") {
      await db.roomChangeRequest.update({
        where: { id: d.requestId },
        data: { status: d.status as RequestStatus, approvedBy: identity.profileId },
      });
    } else if (d.action === "DECIDE_CHECKOUT_REQUEST") {
      await db.checkoutRequest.update({
        where: { id: d.requestId },
        data: { status: d.status as RequestStatus },
      });
    }

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: `RESIDENT_${d.action}`,
      entityType: "ResidentManagement",
      entityId: "linkId" in d ? d.linkId : "admissionId" in d ? d.admissionId : d.requestId,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
