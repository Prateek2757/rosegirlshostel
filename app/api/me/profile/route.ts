import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiStudent } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { normalizeNepalPhone } from "@/src/lib/validation/schemas";
import { GuardianLinkStatus } from "@/src/generated/prisma/client";

export async function GET() {
  try {
    const { student } = await requireApiStudent();
    const record = await db.student.findUnique({
      where: { id: student.id },
      include: {
        emergencyContacts: true,
        studentGuardians: {
          include: { guardian: true },
        },
      },
    });
    return NextResponse.json({ student: record });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const patchProfileSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("UPDATE_CONTACT"),
    phone: z.string().trim().transform(normalizeNepalPhone),
    address: z.string().trim().min(3).max(300),
    dietary: z.string().trim().max(120).optional(),
  }),
  z.object({
    action: z.literal("INVITE_GUARDIAN"),
    relationship: z.string().trim().min(2).max(60),
    invitedContact: z.string().trim().min(5).max(120),
    billing: z.boolean().default(true),
    leave: z.boolean().default(true),
    notices: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("UPDATE_GUARDIAN_CONSENT"),
    linkId: z.string().uuid(),
    billing: z.boolean().optional(),
    leave: z.boolean().optional(),
    notices: z.boolean().optional(),
    revoke: z.boolean().optional(),
  }),
]);

export async function PATCH(request: Request) {
  try {
    const { identity, student } = await requireApiStudent();
    const body = await request.json();
    const parsed = patchProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid profile update." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "UPDATE_CONTACT") {
      await db.student.update({
        where: { id: student.id },
        data: {
          phone: d.phone,
          address: d.address,
          dietary: d.dietary || null,
        },
      });
      await db.profile.update({
        where: { id: identity.profileId },
        data: { phone: d.phone },
      });
      return NextResponse.json({ ok: true });
    }

    if (d.action === "INVITE_GUARDIAN") {
      const rawToken = randomBytes(24).toString("hex");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const invite = await db.guardianInvite.create({
        data: {
          studentId: student.id,
          tokenHash,
          relationship: d.relationship,
          invitedContact: d.invitedContact,
          billing: d.billing,
          leave: d.leave,
          notices: d.notices,
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        },
      });
      await recordAuditLog({
        branchId: student.branchId,
        actorId: identity.profileId,
        action: "STUDENT_GUARDIAN_INVITE_CREATED",
        entityType: "GuardianInvite",
        entityId: invite.id,
      });
      return NextResponse.json({
        invitePath: `/guardian/accept?token=${rawToken}`,
      });
    }

    // Ensure student only updates guardian links belonging to themselves!
    const link = await db.studentGuardian.findFirst({
      where: { id: d.linkId, studentId: student.id },
    });
    if (!link) {
      return NextResponse.json({ error: "Guardian link not found." }, { status: 404 });
    }

    await db.studentGuardian.update({
      where: { id: link.id },
      data: {
        billing: d.billing,
        leave: d.leave,
        notices: d.notices,
        status: d.revoke ? GuardianLinkStatus.REVOKED : undefined,
        revokedAt: d.revoke ? new Date() : undefined,
      },
    });

    await recordAuditLog({
      branchId: student.branchId,
      actorId: identity.profileId,
      action: d.revoke ? "GUARDIAN_CONSENT_REVOKED" : "GUARDIAN_CONSENT_UPDATED",
      entityType: "StudentGuardian",
      entityId: link.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

