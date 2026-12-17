import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { getAuthSessionCheck, resolvePortalHome } from "@/src/lib/auth/session";

function sanitizeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const supabase = await createSupabaseServerClient();

  if (supabase) {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        return NextResponse.redirect(
          `${origin}/login?error=${encodeURIComponent(error.message)}`,
        );
      }
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (error) {
        return NextResponse.redirect(
          `${origin}/verify-email?error=${encodeURIComponent(error.message)}`,
        );
      }
    }
  }

  const check = await getAuthSessionCheck();
  if (check.state === "email_unverified") {
    const emailQuery = check.email ? `?email=${encodeURIComponent(check.email)}` : "";
    return NextResponse.redirect(`${origin}/verify-email${emailQuery}`);
  }

  if (check.state === "not_provisioned") {
    if (supabase) {
      await supabase.auth.signOut();
    }
    return NextResponse.redirect(`${origin}/login?error=not_provisioned`);
  }

  if (check.state !== "authenticated") {
    return NextResponse.redirect(`${origin}/login`);
  }

  if (check.identity.mustChangePassword) {
    return NextResponse.redirect(`${origin}/change-password`);
  }

  const target = nextPath ?? resolvePortalHome(check.identity);
  return NextResponse.redirect(`${origin}${target}`);
}
