import { db, isDatabaseConfigured } from "@/src/lib/db/prisma";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { AccountStatus, RoleCode } from "@/src/generated/prisma/client";

export const STAFF_ROLES: RoleCode[] = [
  RoleCode.OWNER,
  RoleCode.MANAGER,
  RoleCode.ACCOUNTANT,
  RoleCode.WARDEN,
  RoleCode.KITCHEN_MAINTENANCE,
];

export interface VerifiedIdentity {
  authUserId: string;
  email: string | null;
  profileId: string;
  name: string;
  phone: string | null;
  status: AccountStatus;
  mustChangePassword: boolean;
  activeBranchId: string;
  activeBranchName: string;
  roles: RoleCode[];
  permissions: string[];
  studentId: string | null;
  guardianId: string | null;
}

export async function ensureDefaultBranchAndRoles() {
  let branch = await db.branch.findFirst({ where: { active: true } });
  if (!branch) {
    branch = await db.branch.upsert({
      where: { slug: "mid-baneshwor" },
      update: { active: true },
      create: {
        name: "Mid Baneshwor",
        slug: "mid-baneshwor",
        address: "Devkota Sadak, Mid Baneshwor, Kathmandu 44600, Nepal",
        timezone: "Asia/Kathmandu",
        active: true,
      },
    });
  }

  for (const code of Object.values(RoleCode)) {
    await db.role.upsert({
      where: { code },
      update: {},
      create: { code, label: code.replace(/_/g, " ") },
    });
  }

  return branch;
}

export async function getAuthSessionCheck(): Promise<
  | { state: "unconfigured" }
  | { state: "unauthenticated" }
  | { state: "email_unverified"; email: string | null }
  | { state: "not_provisioned"; email: string | null }
  | { state: "authenticated"; identity: VerifiedIdentity }
> {
  const supabase = await createSupabaseServerClient();
  if (!supabase || !isDatabaseConfigured()) {
    return { state: "unconfigured" };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { state: "unauthenticated" };
  }

  if (!user.email_confirmed_at) {
    return { state: "email_unverified", email: user.email ?? null };
  }

  const includeConfig = {
    userRoles: {
      include: {
        branch: true,
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    },
    student: { select: { id: true, branchId: true } },
    guardian: { select: { id: true } },
  } as const;

  let profile = await db.profile.findUnique({
    where: { authUserId: user.id },
    include: includeConfig,
  });

  // Only auto-provision the explicit BOOTSTRAP_OWNER_EMAIL.
  // All other users (students, parents/guardians, staff) must be provisioned by an Admin.
  if (!profile) {
    const bootstrapEmail = process.env.BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase();
    const userEmail = user.email?.trim().toLowerCase() ?? null;
    const isBootstrapOwner = Boolean(
      bootstrapEmail && userEmail && userEmail === bootstrapEmail,
    );

    if (!isBootstrapOwner) {
      return { state: "not_provisioned", email: userEmail };
    }

    const branch = await ensureDefaultBranchAndRoles();
    const ownerRole = await db.role.findUnique({ where: { code: RoleCode.OWNER } });
    const fallbackName =
      (user.user_metadata?.full_name as string | undefined)?.trim() ||
      (user.user_metadata?.name as string | undefined)?.trim() ||
      userEmail?.split("@")[0] ||
      "Hostel Owner";

    profile = await db.profile.create({
      data: {
        authUserId: user.id,
        name: fallbackName,
        email: userEmail,
        phone: (user.phone ?? (user.user_metadata?.phone as string | undefined)) || null,
        mustChangePassword: false,
        status: AccountStatus.ACTIVE,
        userRoles: ownerRole
          ? {
              create: {
                roleId: ownerRole.id,
                branchId: branch.id,
              },
            }
          : undefined,
      },
      include: includeConfig,
    });
  }

  const branchRole = profile.userRoles[0]?.branch;
  const fallbackBranch =
    branchRole ??
    (await db.branch.findFirst({ where: { active: true } })) ??
    (await ensureDefaultBranchAndRoles());

  const roles = profile.userRoles.map((ur) => ur.role.code);
  const permSet = new Set<string>();
  for (const ur of profile.userRoles) {
    for (const rp of ur.role.rolePermissions) {
      permSet.add(rp.permission.code);
    }
  }
  if (roles.includes(RoleCode.OWNER)) {
    permSet.add("*");
  }

  const mustChangePassword =
    profile.mustChangePassword || user.user_metadata?.must_change_password === true;

  return {
    state: "authenticated",
    identity: {
      authUserId: user.id,
      email: profile.email ?? user.email ?? null,
      profileId: profile.id,
      name: profile.name,
      phone: profile.phone,
      status: profile.status,
      mustChangePassword,
      activeBranchId: fallbackBranch.id,
      activeBranchName: fallbackBranch.name,
      roles,
      permissions: Array.from(permSet),
      studentId: profile.student?.id ?? null,
      guardianId: profile.guardian?.id ?? null,
    },
  };
}

export async function getVerifiedIdentity(): Promise<VerifiedIdentity | null> {
  const result = await getAuthSessionCheck();
  return result.state === "authenticated" ? result.identity : null;
}

export function resolvePortalHome(identity: VerifiedIdentity): string {
  if (identity.mustChangePassword) {
    return "/change-password";
  }
  if (identity.roles.some((r) => STAFF_ROLES.includes(r))) {
    return "/admin";
  }
  if (identity.roles.includes(RoleCode.STUDENT) || identity.studentId) {
    return "/student";
  }
  if (identity.roles.includes(RoleCode.GUARDIAN) || identity.guardianId) {
    return "/guardian";
  }
  return "/login?error=not_provisioned";
}
