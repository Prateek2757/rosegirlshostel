"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import {
  GoogleLogoIcon,
  MicrosoftLogoIcon,
  PurpleHeart3DIcon,
} from "@/components/auth/login-icons";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";
import { createSupabaseBrowserClient } from "@/src/lib/supabase/client";

type StatusMessage = {
  tone: "info" | "error";
  text: string;
} | null;

function safeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = safeNextPath(searchParams.get("next"));
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { busyKey, isBusy, run } = useBusyAction();
  const [redirecting, setRedirecting] = useState(false);
  const [status, setStatus] = useState<StatusMessage>(
    urlError === "not_provisioned"
      ? {
          tone: "error",
          text: "Your account has not been provisioned by hostel administration. Contact the hostel office.",
        }
      : urlError === "account_inactive"
        ? {
            tone: "error",
            text: "Your account is currently suspended or inactive. Contact hostel administration.",
          }
        : urlError
          ? { tone: "error", text: urlError }
          : null,
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (redirecting) return;
    setStatus(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setStatus({ tone: "error", text: "Please enter a valid email address." });
      return;
    }
    if (password.length < 6) {
      setStatus({
        tone: "error",
        text: "Please enter your password (at least 6 characters).",
      });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setStatus({
        tone: "error",
        text: "Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.",
      });
      return;
    }

    await run("login", async () => {
      try {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes("email not confirmed")) {
            setRedirecting(true);
            router.push(`/verify-email?email=${encodeURIComponent(trimmedEmail)}`);
            return;
          }
          setStatus({ tone: "error", text: error.message });
          return;
        }

        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        const payload = (await meRes.json()) as {
          authenticated?: boolean;
          emailUnverified?: boolean;
          notProvisioned?: boolean;
          mustChangePassword?: boolean;
          portalHome?: string;
          error?: string;
        };

        if (payload.emailUnverified) {
          setRedirecting(true);
          router.push(`/verify-email?email=${encodeURIComponent(trimmedEmail)}`);
          return;
        }

        if (meRes.status === 403 || payload.notProvisioned) {
          await supabase.auth.signOut();
          setStatus({
            tone: "error",
            text:
              payload.error ??
              "Your account has not been provisioned by hostel administration.",
          });
          return;
        }

        setRedirecting(true);
        if (payload.mustChangePassword) {
          router.push("/change-password");
          router.refresh();
          return;
        }

        const target = nextParam ?? payload.portalHome ?? "/student";
        router.push(target);
        router.refresh();
      } catch {
        setStatus({ tone: "error", text: "Unable to log in right now. Please try again." });
      }
    });
  }

  async function handleForgotPassword() {
    if (redirecting) return;
    setStatus(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setStatus({
        tone: "error",
        text: "Enter your email address above first, then click Forgot your password?.",
      });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setStatus({
        tone: "error",
        text: "Supabase Auth is not configured yet. Add your Supabase keys to .env.",
      });
      return;
    }

    await run("forgot-password", async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/change-password`,
      });
      if (error) {
        setStatus({ tone: "error", text: error.message });
      } else {
        setStatus({
          tone: "info",
          text: "Password reset instructions have been sent to your email.",
        });
      }
    });
  }

  async function handleSocialAuth(provider: "google" | "azure") {
    if (redirecting) return;
    setStatus(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setStatus({
        tone: "error",
        text: "Supabase Auth is not configured yet. Add your Supabase keys to .env.",
      });
      return;
    }

    await run(`oauth-${provider}`, async () => {
      const nextQuery = nextParam ? `?next=${encodeURIComponent(nextParam)}` : "";
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback${nextQuery}`,
        },
      });
      if (error) {
        setStatus({ tone: "error", text: error.message });
        return;
      }
      setRedirecting(true);
    });
  }

  return (
    <div className="flex w-full flex-col justify-between rounded-[24px] border border-[#f2eef7] bg-white px-6 py-7 shadow-[0_16px_48px_-12px_rgba(68,48,96,0.12),0_4px_16px_-4px_rgba(68,48,96,0.05)] sm:px-8 sm:py-8 md:py-9 lg:px-9 lg:py-10">
      <div>
        <div className="text-center">
          <h2 className="font-heading text-[22px] font-bold tracking-[-0.015em] text-[#2e2938] md:text-[23px]">
            Log in to your account
          </h2>
          <p className="mt-1.5 flex items-center justify-center gap-1 text-[13.5px] font-normal text-[#6f687a]">
            <span>We&apos;re happy to see you again!</span>
            <PurpleHeart3DIcon className="size-4 shrink-0" />
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-[13px] font-semibold text-[#453f52]"
            >
              Email address
            </label>
            <div className="flex h-[46px] items-center gap-2.5 rounded-[12px] border-[1.5px] border-[#d7caf5] bg-white px-2.5 transition-all focus-within:border-[#9572f0] focus-within:ring-3 focus-within:ring-[#9572f0]/15">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#ede7fc] text-[#8a6be6]">
                <Mail className="size-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="h-full w-full bg-transparent text-[13.5px] text-[#2e2938] outline-none placeholder:text-[#9892a3]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-[13px] font-semibold text-[#453f52]"
            >
              Password
            </label>
            <div className="flex h-[46px] items-center gap-2.5 rounded-[12px] border border-[#e5e1ed] bg-white px-2.5 transition-all focus-within:border-[#9572f0] focus-within:ring-3 focus-within:ring-[#9572f0]/15">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#ede7fc] text-[#8a6be6]">
                <Lock className="size-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-full w-full bg-transparent text-[13.5px] text-[#2e2938] outline-none placeholder:text-[#9892a3]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-[#857f91] transition-colors hover:text-[#4b4459]"
              >
                {showPassword ? (
                  <EyeOff className="size-[17px]" strokeWidth={1.85} />
                ) : (
                  <Eye className="size-[17px]" strokeWidth={1.85} />
                )}
              </button>
            </div>

            <div className="mt-2 flex justify-end">
              <button
                type="button"
                disabled={isBusy || redirecting}
                onClick={() => void handleForgotPassword()}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#7e5ce4] transition-colors hover:text-[#6340cf] disabled:opacity-60"
              >
                {busyKey === "forgot-password" && <Loader2 className="size-3 animate-spin" />}
                {busyKey === "forgot-password" ? "Sending reset link..." : "Forgot your password?"}
              </button>
            </div>
          </div>

          {status && (
            <p
              role={status.tone === "error" ? "alert" : "status"}
              className={
                status.tone === "error"
                  ? "rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-medium text-red-700"
                  : "rounded-[10px] border border-[#e3dbf9] bg-[#f6f3fe] px-3 py-2 text-[12.5px] font-medium text-[#5c469c]"
              }
            >
              {status.text}
            </p>
          )}

          <button
            type="submit"
            disabled={isBusy || redirecting}
            className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-gradient-to-b from-[#a78bfa] to-[#916ff2] text-[14px] font-semibold text-white shadow-[0_6px_18px_-4px_rgba(145,111,242,0.48),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all hover:from-[#9d7ef8] hover:to-[#8460ec] active:translate-y-px disabled:opacity-70"
          >
            {(busyKey === "login" || redirecting) && <Loader2 className="size-4 animate-spin" />}
            <span>{busyKey === "login" || redirecting ? "Logging in..." : "Log in"}</span>
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-[#ebe8f0]" />
          <span className="text-[12px] font-medium text-[#756f80]">or</span>
          <span className="h-px flex-1 bg-[#ebe8f0]" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isBusy || redirecting}
            onClick={() => void handleSocialAuth("google")}
            className="flex h-[42px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-[#e5e2ec] bg-white text-[13.5px] font-medium text-[#3d3749] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-[#d8d2e6] hover:bg-[#faf8fd] disabled:opacity-70"
          >
            {busyKey === "oauth-google" ? (
              <Loader2 className="size-[17px] shrink-0 animate-spin text-[#7e5ce4]" />
            ) : (
              <GoogleLogoIcon className="size-[17px] shrink-0" />
            )}
            <span>{busyKey === "oauth-google" ? "Redirecting to Google..." : "Continue with Google"}</span>
          </button>

          <button
            type="button"
            disabled={isBusy || redirecting}
            onClick={() => void handleSocialAuth("azure")}
            className="flex h-[42px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-[#e5e2ec] bg-white text-[13.5px] font-medium text-[#3d3749] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-[#d8d2e6] hover:bg-[#faf8fd] disabled:opacity-70"
          >
            {busyKey === "oauth-azure" ? (
              <Loader2 className="size-[16px] shrink-0 animate-spin text-[#7e5ce4]" />
            ) : (
              <MicrosoftLogoIcon className="size-[16px] shrink-0" />
            )}
            <span>{busyKey === "oauth-azure" ? "Redirecting to Microsoft..." : "Continue with Microsoft"}</span>
          </button>
        </div>
      </div>

      <p className="mt-6 text-center text-[12.5px] text-[#5c5668]">
        Have an email OTP?{" "}
        <Link
          href="/verify-email"
          className="font-medium text-[#7e5ce4] underline decoration-[#7e5ce4]/50 underline-offset-2 transition-colors hover:text-[#6340cf]"
        >
          Verify email
        </Link>{" "}
        ·{" "}
        <Link
          href="/contact"
          className="font-medium text-[#7e5ce4] underline decoration-[#7e5ce4]/50 underline-offset-2 transition-colors hover:text-[#6340cf]"
        >
          Contact office
        </Link>
      </p>
    </div>
  );
}
