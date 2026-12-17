import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiIdentity } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { GuardianLinkStatus, RoleCode } from "@/src/generated/prisma/client";

const acceptSchema = z.object({
  token: z.string().trim().min(10),
  phone: z.string().trim().min(7).max(20).optional(),
  address: z.string().trim().max(250).optional(),
});

export async function POST(request: Request) {
  try {
    const identity = await requireApiIdentity();
    const body = await request.json();
    const parsed = acceptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid invitation token." }, { status: 400 });
    }

    const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
    const invite = await db.guardianInvite.findUnique({
      where: { tokenHash },
      include: { student: true },
    });

    if (!invite || invite.usedAt || invite.expiresAt <= new Date()) {
      return NextResponse.json(
        { error: "This guardian invitation link is invalid, used, or expired." },
        { status: 400 },
      );
    }

    const result = await db.$transaction(async (tx) => {
      const guardian = await tx.guardian.upsert({
        where: { profileId: identity.profileId },
        update: {
          name: identity.name,
          phone: parsed.data.phone ?? identity.phone ?? invite.invitedContact,
          email: identity.email,
          address: parsed.data.address ?? undefined,
        },
        create: {
          profileId: identity.profileId,
          name: identity.name,
          phone: parsed.data.phone ?? identity.phone ?? invite.invitedContact,
          email: identity.email,
          address: parsed.data.address ?? null,
        },
      });

      const link = await tx.studentGuardian.upsert({
        where: {
          studentId_guardianId: {
            studentId: invite.studentId,
            guardianId: guardian.id,
          },
        },
        update: {
          relationship: invite.relationship,
          billing: invite.billing,
          leave: invite.leave,
          notices: invite.notices,
          status: GuardianLinkStatus.ACTIVE,
          approvedAt: new Date(),
          revokedAt: null,
        },
        create: {
          studentId: invite.studentId,
          guardianId: guardian.id,
          relationship: invite.relationship,
          billing: invite.billing,
          leave: invite.leave,
          notices: invite.notices,
          status: GuardianLinkStatus.ACTIVE,
          approvedAt: new Date(),
        },
      });

      await tx.guardianInvite.update({
        where: { id: invite.id },
        data: { usedAt: new Date() },
      });

      const guardianRole = await tx.role.findUnique({ where: { code: RoleCode.GUARDIAN } });
      if (guardianRole) {
        await tx.userRole.upsert({
          where: {
            profileId_roleId_branchId: {
              profileId: identity.profileId,
              roleId: guardianRole.id,
              branchId: invite.student.branchId,
            },
          },
          update: {},
          create: {
            profileId: identity.profileId,
            roleId: guardianRole.id,
            branchId: invite.student.branchId,
          },
        });
      }

      return { guardian, link };
    });

    await recordAuditLog({
      branchId: invite.student.branchId,
      actorId: identity.profileId,
      action: "GUARDIAN_INVITE_ACCEPTED",
      entityType: "StudentGuardian",
      entityId: result.link.id,
      metadata: { studentId: invite.studentId },
    });

    return NextResponse.json({ ok: true, linkId: result.link.id });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

