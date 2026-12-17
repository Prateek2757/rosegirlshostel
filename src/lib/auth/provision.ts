import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { db } from "@/src/lib/db/prisma";
import { ensureDefaultBranchAndRoles } from "@/src/lib/auth/session";
import { getSupabaseConfig } from "@/src/lib/supabase/config";
import { createSupabaseAdminClient } from "@/src/lib/supabase/server";
import { site } from "@/lib/data/site";
import { AccountStatus, RoleCode } from "@/src/generated/prisma/client";

export function generateTemporaryPassword(length = 10): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(length);
  let out = "Rg";
  for (let i = 0; i < length - 2; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return `${out}9`;
}

function createAnonAuthClient() {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  return createClient(cfg.url, cfg.publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function sendEmailVerificationOtpAndLink(params: {
  email: string;
  origin?: string;
}): Promise<{ sent: boolean; error?: string }> {
  const anon = createAnonAuthClient();
  if (!anon) {
    return { sent: false, error: "Supabase public keys are not configured." };
  }

  const baseUrl = params.origin?.trim() || site.url.replace(/\/$/, "");
  const emailRedirectTo = `${baseUrl}/auth/callback?next=/change-password`;

  const { error } = await anon.auth.resend({
    type: "signup",
    email: params.email.trim().toLowerCase(),
    options: { emailRedirectTo },
  });

  if (!error) {
    return { sent: true };
  }

  // Fallback to invite email if user hasn't received signup confirmation
  const admin = createSupabaseAdminClient();
  if (admin) {
    const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(
      params.email.trim().toLowerCase(),
      { redirectTo: emailRedirectTo },
    );
    if (!inviteErr) {
      return { sent: true };
    }
    return { sent: false, error: inviteErr.message };
  }

  return { sent: false, error: error.message };
}

export async function provisionSupabaseAccount(params: {
  email: string;
  temporaryPassword: string;
  name: string;
  phone?: string | null;
  branchId: string;
  roleCode: RoleCode;
  mustChangePassword?: boolean;
  requireEmailVerification?: boolean;
  origin?: string;
}) {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required in .env to create student/parent login accounts.",
    );
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const mustChange = params.mustChangePassword ?? true;
  const requireVerify = params.requireEmailVerification ?? true;

  await ensureDefaultBranchAndRoles();
  const role = await db.role.findUniqueOrThrow({ where: { code: params.roleCode } });

  const existingProfile = await db.profile.findFirst({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
  });

  if (existingProfile) {
    await db.userRole.upsert({
      where: {
        profileId_roleId_branchId: {
          profileId: existingProfile.id,
          roleId: role.id,
          branchId: params.branchId,
        },
      },
      update: {},
      create: {
        profileId: existingProfile.id,
        roleId: role.id,
        branchId: params.branchId,
      },
    });
    return {
      profile: existingProfile,
      createdAuthUser: false,
      verificationSent: false,
      verificationError: undefined as string | undefined,
    };
  }

  let authUserId: string | null = null;
  let needsVerificationSend = requireVerify;

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: params.temporaryPassword,
    email_confirm: !requireVerify,
    user_metadata: {
      full_name: params.name,
      must_change_password: mustChange,
    },
  });

  if (createError) {
    const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const match = listed.users.find(
      (u) => u.email?.trim().toLowerCase() === normalizedEmail,
    );
    if (!match) {
      throw new Error(createError.message);
    }
    authUserId = match.id;
    needsVerificationSend = requireVerify && !match.email_confirmed_at;
    await admin.auth.admin.updateUserById(match.id, {
      password: params.temporaryPassword,
      user_metadata: {
        ...(match.user_metadata ?? {}),
        full_name: params.name,
        must_change_password: mustChange,
      },
    });
  } else {
    authUserId = created.user.id;
  }

  const profile = await db.profile.create({
    data: {
      authUserId,
      name: params.name,
      email: normalizedEmail,
      phone: params.phone ?? null,
      mustChangePassword: mustChange,
      status: AccountStatus.ACTIVE,
      userRoles: {
        create: {
          roleId: role.id,
          branchId: params.branchId,
        },
      },
    },
  });

  let verificationSent = false;
  let verificationError: string | undefined;
  if (needsVerificationSend) {
    const sendResult = await sendEmailVerificationOtpAndLink({
      email: normalizedEmail,
      origin: params.origin,
    });
    verificationSent = sendResult.sent;
    verificationError = sendResult.error;
  }

  return {
    profile,
    createdAuthUser: true,
    verificationSent,
    verificationError,
  };
}

export async function resetUserTemporaryPassword(params: {
  profileId: string;
  temporaryPassword: string;
}) {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required in .env to reset passwords.");
  }

  const profile = await db.profile.findUnique({ where: { id: params.profileId } });
  if (!profile) {
    throw new Error("Profile not found.");
  }

  const { data: existingUser } = await admin.auth.admin.getUserById(profile.authUserId);
  const meta = (existingUser.user?.user_metadata ?? {}) as Record<string, unknown>;

  const { error } = await admin.auth.admin.updateUserById(profile.authUserId, {
    password: params.temporaryPassword,
    user_metadata: {
      ...meta,
      must_change_password: true,
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  await db.profile.update({
    where: { id: profile.id },
    data: { mustChangePassword: true },
  });

  return profile;
}

export async function getAuthVerificationMap(): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>();
  const admin = createSupabaseAdminClient();
  if (!admin) return map;

  try {
    const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of data.users) {
      map.set(u.id, Boolean(u.email_confirmed_at));
    }
  } catch {
    // Non-fatal if service key isn't active
  }
  return map;
}
