import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiIdentity } from "@/src/lib/auth/guards";
import { resolvePortalHome } from "@/src/lib/auth/session";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/src/lib/supabase/server";

const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(128)
      .refine(
        (v) => /[A-Za-z]/.test(v) && /\d/.test(v),
        "Password must include at least one letter and one number.",
      ),
    confirmPassword: z.string().min(1),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  try {
    const identity = await requireApiIdentity({ allowPasswordChangePending: true });
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password." },
        { status: 400 },
      );
    }

    const admin = createSupabaseAdminClient();
    const supabase = await createSupabaseServerClient();

    if (admin) {
      const { data: userRes } = await admin.auth.admin.getUserById(identity.authUserId);
      const existingMeta = (userRes.user?.user_metadata ?? {}) as Record<string, unknown>;
      const { error } = await admin.auth.admin.updateUserById(identity.authUserId, {
        password: parsed.data.newPassword,
        user_metadata: {
          ...existingMeta,
          must_change_password: false,
        },
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      // Also refresh current SSR session metadata if browser cookie exists.
      if (supabase) {
        await supabase.auth.updateUser({
          password: parsed.data.newPassword,
          data: { must_change_password: false },
        });
      }
    } else if (supabase) {
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.newPassword,
        data: { must_change_password: false },
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    } else {
      return NextResponse.json({ error: "Auth service unavailable." }, { status: 503 });
    }

    await db.profile.update({
      where: { id: identity.profileId },
      data: { mustChangePassword: false },
    });

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: "FIRST_LOGIN_PASSWORD_CHANGED",
      entityType: "Profile",
      entityId: identity.profileId,
    });

    const portalHome = resolvePortalHome({
      ...identity,
      mustChangePassword: false,
    });

    return NextResponse.json({ ok: true, portalHome });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

