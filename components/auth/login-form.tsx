"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import {
  GoogleLogoIcon,
  MicrosoftLogoIcon,
  PurpleHeart3DIcon,
} from "@/components/auth/login-icons";

type StatusMessage = {
  tone: "info" | "error";
  text: string;
} | null;

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<StatusMessage>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus(null);

    if (!email.trim() || !email.includes("@")) {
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

    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setStatus({
        tone: "info",
        text: "Resident portal sign-in is being activated. Please contact the hostel office for access.",
      });
    }, 500);
  }

  function handleSocialAuth(provider: "Google" | "Microsoft") {
    setStatus({
      tone: "info",
      text: `${provider} sign-in will be available once portal accounts are enabled.`,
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
              onClick={() =>
                setStatus({
                  tone: "info",
                  text: "Please contact the hostel warden or office to reset your password.",
                })
              }
              className="text-[12px] font-medium text-[#7e5ce4] transition-colors hover:text-[#6340cf]"
            >
              Forgot your password?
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
          disabled={submitting}
          className="h-[44px] w-full rounded-[12px] bg-gradient-to-b from-[#a78bfa] to-[#916ff2] text-[14px] font-semibold text-white shadow-[0_6px_18px_-4px_rgba(145,111,242,0.48),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all hover:from-[#9d7ef8] hover:to-[#8460ec] active:translate-y-px disabled:opacity-70"
        >
          {submitting ? "Logging in..." : "Log in"}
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
          onClick={() => handleSocialAuth("Google")}
          className="flex h-[42px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-[#e5e2ec] bg-white text-[13.5px] font-medium text-[#3d3749] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-[#d8d2e6] hover:bg-[#faf8fd]"
        >
          <GoogleLogoIcon className="size-[17px] shrink-0" />
          <span>Continue with Google</span>
        </button>

        <button
          type="button"
          onClick={() => handleSocialAuth("Microsoft")}
          className="flex h-[42px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-[#e5e2ec] bg-white text-[13.5px] font-medium text-[#3d3749] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-[#d8d2e6] hover:bg-[#faf8fd]"
        >
          <MicrosoftLogoIcon className="size-[16px] shrink-0" />
          <span>Continue with Microsoft</span>
        </button>
      </div>
      </div>

      <p className="mt-6 text-center text-[12.5px] text-[#5c5668]">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-medium text-[#7e5ce4] underline decoration-[#7e5ce4]/50 underline-offset-2 transition-colors hover:text-[#6340cf]"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}
