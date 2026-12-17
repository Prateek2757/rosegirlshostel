import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { AccountStatus, GuardianLinkStatus, RoleCode } from "@/src/generated/prisma/client";
import { db, DatabaseNotConfiguredError } from "@/src/lib/db/prisma";
import {
  getAuthSessionCheck,
  resolvePortalHome,
  STAFF_ROLES,
  type VerifiedIdentity,
} from "@/src/lib/auth/session";

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export function hasPermission(identity: VerifiedIdentity, permission: string): boolean {
  if (identity.roles.includes(RoleCode.OWNER) || identity.permissions.includes("*")) {
    return true;
  }
  return identity.permissions.includes(permission);
}

export async function requirePageIdentity(
  nextPath: string,
  options?: { allowPasswordChangePending?: boolean },
): Promise<VerifiedIdentity> {
  const check = await getAuthSessionCheck();
  if (check.state === "email_unverified") {
    const emailQuery = check.email ? `?email=${encodeURIComponent(check.email)}` : "";
    redirect(`/verify-email${emailQuery}`);
  }
  if (check.state === "not_provisioned") {
    redirect("/login?error=not_provisioned");
  }
  if (check.state !== "authenticated") {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const { identity } = check;
  if (identity.status !== AccountStatus.ACTIVE) {
    redirect("/login?error=account_inactive");
  }
  if (identity.mustChangePassword && !options?.allowPasswordChangePending) {
    redirect("/change-password");
  }
  return identity;
}

export async function requireAdminPage(requiredRoles: RoleCode[] = STAFF_ROLES) {
  const identity = await requirePageIdentity("/admin");
  const allowed = identity.roles.some((r) => requiredRoles.includes(r));
  if (!allowed) {
    redirect(resolvePortalHome(identity));
  }
  return identity;
}

export async function requireStudentPage() {
  const identity = await requirePageIdentity("/student");
  if (!identity.studentId && !identity.roles.includes(RoleCode.STUDENT)) {
    redirect(resolvePortalHome(identity));
  }

  const student = await db.student.findUnique({
    where: { profileId: identity.profileId },
    include: {
      branch: true,
      admissions: {
        orderBy: { createdAt: "desc" },
        include: {
          bedAllocations: {
            where: { endAt: null },
            include: {
              bed: {
                include: {
                  room: { include: { floor: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!student) {
    redirect("/login?error=not_provisioned");
  }

  const activeAdmission =
    student.admissions.find((a) => a.status === "ACTIVE" || a.status === "APPROVED") ??
    student.admissions[0] ??
    null;

  return { identity, student, activeAdmission };
}

export async function requireGuardianPage() {
  const identity = await requirePageIdentity("/guardian");
  const guardian = await db.guardian.findUnique({
    where: { profileId: identity.profileId },
    include: {
      studentGuardians: {
        where: {
          status: GuardianLinkStatus.ACTIVE,
          revokedAt: null,
        },
        include: {
          student: {
            include: {
              branch: true,
              admissions: {
                where: { status: { in: ["APPROVED", "ACTIVE"] } },
                orderBy: { createdAt: "desc" },
                take: 1,
                include: {
                  bedAllocations: {
                    where: { endAt: null },
                    include: {
                      bed: { include: { room: { include: { floor: true } } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!guardian && !identity.roles.includes(RoleCode.GUARDIAN)) {
    redirect(resolvePortalHome(identity));
  }

  return {
    identity,
    guardian,
    links: guardian?.studentGuardians ?? [],
  };
}

// ============================================================================
// API Route Guards
// ============================================================================

export async function requireApiIdentity(options?: {
  allowPasswordChangePending?: boolean;
}): Promise<VerifiedIdentity> {
  const check = await getAuthSessionCheck();
  if (check.state === "email_unverified") {
    throw new AuthError(403, "Please verify your email address via OTP or link before signing in.");
  }
  if (check.state === "not_provisioned") {
    throw new AuthError(403, "Your account has not been provisioned by hostel administration.");
  }
  if (check.state !== "authenticated") {
    throw new AuthError(401, "Authentication required.");
  }
  const { identity } = check;
  if (identity.status !== AccountStatus.ACTIVE) {
    throw new AuthError(403, "Account is suspended or inactive.");
  }
  if (identity.mustChangePassword && !options?.allowPasswordChangePending) {
    throw new AuthError(403, "You must change your temporary password before accessing the portal.");
  }
  return identity;
}

export async function requireApiAdmin(
  allowedRoles: RoleCode[] = STAFF_ROLES,
  requiredPermission?: string,
): Promise<VerifiedIdentity> {
  const identity = await requireApiIdentity();
  const hasRole = identity.roles.some((r) => allowedRoles.includes(r));
  if (!hasRole) {
    throw new AuthError(403, "Insufficient staff permissions.");
  }
  if (requiredPermission && !hasPermission(identity, requiredPermission)) {
    throw new AuthError(403, `Missing required permission: ${requiredPermission}`);
  }
  return identity;
}

export async function requireApiStudent() {
  const identity = await requireApiIdentity();
  const student = await db.student.findUnique({
    where: { profileId: identity.profileId },
    include: {
      admissions: {
        where: { status: { in: ["APPROVED", "ACTIVE"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!student) {
    throw new AuthError(403, "Student resident profile not found.");
  }
  return {
    identity,
    student,
    activeAdmission: student.admissions[0] ?? null,
  };
}

export async function requireApiGuardian() {
  const identity = await requireApiIdentity();
  const guardian = await db.guardian.findUnique({
    where: { profileId: identity.profileId },
    include: {
      studentGuardians: {
        where: { status: GuardianLinkStatus.ACTIVE, revokedAt: null },
      },
    },
  });
  if (!guardian) {
    throw new AuthError(403, "Guardian profile not found.");
  }
  return {
    identity,
    guardian,
    links: guardian.studentGuardians,
  };
}

export function apiErrorResponse(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof DatabaseNotConfiguredError) {
    return NextResponse.json({ error: err.message }, { status: 503 });
  }
  console.error("[api_error]", err);
  return NextResponse.json(
    { error: "Unable to complete request. Please try again." },
    { status: 500 },
  );
}
