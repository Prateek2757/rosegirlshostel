"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Loader2, Mail, RefreshCw } from "lucide-react";
import { PurpleHeart3DIcon } from "@/components/auth/login-icons";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";
import { createSupabaseBrowserClient } from "@/src/lib/supabase/client";

type StatusState = {
  tone: "info" | "error";
  text: string;
} | null;

export function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const { busyKey, isBusy, run } = useBusyAction();
  const [redirecting, setRedirecting] = useState(false);
  const [status, setStatus] = useState<StatusState>(
    urlError ? { tone: "error", text: urlError } : null,
  );

  async function handleVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (redirecting) return;
    setStatus(null);

    const trimmedEmail = email.trim().toLowerCase();
    const token = otp.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setStatus({ tone: "error", text: "Please enter your registered email address." });
      return;
    }
    if (token.length < 6) {
      setStatus({ tone: "error", text: "Please enter the 6-digit OTP code from your email." });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setStatus({ tone: "error", text: "Supabase Auth is not configured." });
      return;
    }

    await run("verify-otp", async () => {
      try {
        // Try signup OTP first; fall back to invite or email OTP types if admin sent an invite.
        let verified = false;
        let lastErr = "Invalid or expired OTP code.";
        for (const otpType of ["signup", "invite", "email"] as const) {
          const { data, error } = await supabase.auth.verifyOtp({
            email: trimmedEmail,
            token,
            type: otpType,
          });
          if (!error && data.session) {
            verified = true;
            break;
          }
          if (error) {
            lastErr = error.message;
          }
        }

        if (!verified) {
          setStatus({ tone: "error", text: lastErr });
          return;
        }

        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        const payload = (await meRes.json()) as {
          mustChangePassword?: boolean;
          portalHome?: string;
          notProvisioned?: boolean;
          error?: string;
        };

        if (meRes.status === 403 && payload.notProvisioned) {
          await supabase.auth.signOut();
          setStatus({
            tone: "error",
            text: payload.error ?? "Account not provisioned by hostel administration.",
          });
          return;
        }

        setRedirecting(true);
        if (payload.mustChangePassword) {
          router.push("/change-password");
        } else {
          router.push(payload.portalHome ?? "/student");
        }
        router.refresh();
      } catch {
        setStatus({ tone: "error", text: "Unable to verify OTP right now. Please try again." });
      }
    });
  }

  async function handleResend() {
    if (redirecting) return;
    setStatus(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setStatus({ tone: "error", text: "Enter your email address first to resend." });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    await run("resend-otp", async () => {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: trimmedEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/change-password`,
        },
      });
      if (error) {
        setStatus({ tone: "error", text: error.message });
      } else {
        setStatus({
          tone: "info",
          text: "Verification link and OTP code resent! Check your inbox or spam folder.",
        });
      }
    });
  }

  return (
    <div className="flex w-full flex-col justify-between rounded-[24px] border border-[#f2eef7] bg-white px-6 py-7 shadow-[0_16px_48px_-12px_rgba(68,48,96,0.12),0_4px_16px_-4px_rgba(68,48,96,0.05)] sm:px-8 sm:py-8 md:py-9 lg:px-9 lg:py-10">
      <div>
        <div className="text-center">
          <h2 className="font-heading text-[22px] font-bold tracking-[-0.015em] text-[#2e2938] md:text-[23px]">
            Verify your email
          </h2>
          <p className="mt-1.5 flex items-center justify-center gap-1 text-[13.5px] font-normal text-[#6f687a]">
            <span>Enter the 6-digit OTP sent to your email</span>
            <PurpleHeart3DIcon className="size-4 shrink-0" />
          </p>
        </div>

        <form onSubmit={handleVerify} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="verify-email"
              className="mb-1.5 block text-[13px] font-semibold text-[#453f52]"
            >
              Email address
            </label>
            <div className="flex h-[46px] items-center gap-2.5 rounded-[12px] border-[1.5px] border-[#d7caf5] bg-white px-2.5 transition-all focus-within:border-[#9572f0] focus-within:ring-3 focus-within:ring-[#9572f0]/15">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#ede7fc] text-[#8a6be6]">
                <Mail className="size-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <input
                id="verify-email"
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
              htmlFor="verify-otp"
              className="mb-1.5 block text-[13px] font-semibold text-[#453f52]"
            >
              Verification OTP code
            </label>
            <div className="flex h-[46px] items-center gap-2.5 rounded-[12px] border border-[#e5e1ed] bg-white px-2.5 transition-all focus-within:border-[#9572f0] focus-within:ring-3 focus-within:ring-[#9572f0]/15">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#ede7fc] text-[#8a6be6]">
                <KeyRound className="size-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <input
                id="verify-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit OTP code"
                className="h-full w-full bg-transparent tracking-[0.18em] text-[14px] font-semibold text-[#2e2938] outline-none placeholder:tracking-normal placeholder:font-normal placeholder:text-[#9892a3]"
              />
            </div>

            <div className="mt-2 flex justify-end">
              <button
                type="button"
                disabled={isBusy || redirecting}
                onClick={() => void handleResend()}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#7e5ce4] transition-colors hover:text-[#6340cf] disabled:opacity-60"
              >
                <RefreshCw className={`size-3 ${busyKey === "resend-otp" ? "animate-spin" : ""}`} />
                {busyKey === "resend-otp" ? "Sending..." : "Resend verification email"}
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
            {(busyKey === "verify-otp" || redirecting) && <Loader2 className="size-4 animate-spin" />}
            <span>{busyKey === "verify-otp" || redirecting ? "Verifying..." : "Verify & Continue"}</span>
          </button>
        </form>
      </div>

      <p className="mt-6 text-center text-[12.5px] text-[#5c5668]">
        Already verified?{" "}
        <Link
          href="/login"
          className="font-medium text-[#7e5ce4] underline decoration-[#7e5ce4]/50 underline-offset-2 transition-colors hover:text-[#6340cf]"
        >
          Back to Log in
        </Link>
      </p>
    </div>
  );
}

