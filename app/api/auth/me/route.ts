import { NextResponse } from "next/server";
import { getAuthSessionCheck, resolvePortalHome } from "@/src/lib/auth/session";
import { isDatabaseConfigured } from "@/src/lib/db/prisma";
import { isSupabaseConfigured } from "@/src/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured() || !isDatabaseConfigured()) {
    return NextResponse.json(
      { authenticated: false, configured: false },
      { status: 200 },
    );
  }

  const check = await getAuthSessionCheck();
  if (check.state === "email_unverified") {
    return NextResponse.json(
      {
        authenticated: false,
        configured: true,
        emailUnverified: true,
        email: check.email,
        error: "Please verify your email via the link or OTP code sent to your inbox.",
      },
      { status: 403 },
    );
  }

  if (check.state === "not_provisioned") {
    return NextResponse.json(
      {
        authenticated: false,
        configured: true,
        notProvisioned: true,
        error: "Your account has not been provisioned by hostel administration.",
      },
      { status: 403 },
    );
  }

  if (check.state !== "authenticated") {
    return NextResponse.json({ authenticated: false, configured: true }, { status: 401 });
  }

  const { identity } = check;
  return NextResponse.json({
    authenticated: true,
    configured: true,
    mustChangePassword: identity.mustChangePassword,
    portalHome: resolvePortalHome(identity),
    identity: {
      profileId: identity.profileId,
      name: identity.name,
      email: identity.email,
      roles: identity.roles,
      branchName: identity.activeBranchName,
    },
  });
}
