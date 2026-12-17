"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import { PurpleHeart3DIcon } from "@/components/auth/login-icons";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

export function ChangePasswordForm({ userName }: { userName: string }) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const { isBusy, run } = useBusyAction();
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError("Use at least 8 characters including a letter and a number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    await run("change-password", async () => {
      try {
        const res = await fetch("/api/auth/change-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword, confirmPassword }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error ?? "Unable to update password.");
          return;
        }

        setRedirecting(true);
        router.push(json.portalHome ?? "/student");
        router.refresh();
      } catch {
        setError("Network error while updating password.");
      }
    });
  }

  return (
    <div className="flex w-full flex-col justify-between rounded-[24px] border border-[#f2eef7] bg-white px-6 py-7 shadow-[0_16px_48px_-12px_rgba(68,48,96,0.12),0_4px_16px_-4px_rgba(68,48,96,0.05)] sm:px-8 sm:py-8 md:py-9 lg:px-9 lg:py-10">
      <div>
        <div className="text-center">
          <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl bg-[#ede7fc] text-[#8a6be6]">
            <ShieldCheck className="size-6" />
          </span>
          <h2 className="font-heading text-[22px] font-bold tracking-[-0.015em] text-[#2e2938] md:text-[23px]">
            Set your new password
          </h2>
          <p className="mt-1.5 flex items-center justify-center gap-1 text-[13.5px] font-normal text-[#6f687a]">
            <span>Hi {userName}, update your temporary password</span>
            <PurpleHeart3DIcon className="size-4 shrink-0" />
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-[13px] font-semibold text-[#453f52]"
            >
              New password
            </label>
            <div className="flex h-[46px] items-center gap-2.5 rounded-[12px] border-[1.5px] border-[#d7caf5] bg-white px-2.5 transition-all focus-within:border-[#9572f0] focus-within:ring-3 focus-within:ring-[#9572f0]/15">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#ede7fc] text-[#8a6be6]">
                <Lock className="size-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <input
                id="new-password"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars (letters & numbers)"
                className="h-full w-full bg-transparent text-[13.5px] text-[#2e2938] outline-none placeholder:text-[#9892a3]"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                aria-label={showNew ? "Hide password" : "Show password"}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-[#857f91] hover:text-[#4b4459]"
              >
                {showNew ? <EyeOff className="size-[17px]" /> : <Eye className="size-[17px]" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="mb-1.5 block text-[13px] font-semibold text-[#453f52]"
            >
              Confirm new password
            </label>
            <div className="flex h-[46px] items-center gap-2.5 rounded-[12px] border border-[#e5e1ed] bg-white px-2.5 transition-all focus-within:border-[#9572f0] focus-within:ring-3 focus-within:ring-[#9572f0]/15">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#ede7fc] text-[#8a6be6]">
                <Lock className="size-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <input
                id="confirm-password"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="h-full w-full bg-transparent text-[13.5px] text-[#2e2938] outline-none placeholder:text-[#9892a3]"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={showConfirm ? "Hide password" : "Show password"}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-[#857f91] hover:text-[#4b4459]"
              >
                {showConfirm ? (
                  <EyeOff className="size-[17px]" />
                ) : (
                  <Eye className="size-[17px]" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-medium text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isBusy || redirecting}
            className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-gradient-to-b from-[#a78bfa] to-[#916ff2] text-[14px] font-semibold text-white shadow-[0_6px_18px_-4px_rgba(145,111,242,0.48),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all hover:from-[#9d7ef8] hover:to-[#8460ec] active:translate-y-px disabled:opacity-70"
          >
            {(isBusy || redirecting) && <Loader2 className="size-4 animate-spin" />}
            <span>{isBusy || redirecting ? "Updating password..." : "Save & Enter Portal"}</span>
          </button>
        </form>
      </div>

      <p className="mt-6 text-center text-[12px] text-[#6f687a]">
        Password change is required on first login for your safety and privacy.
      </p>
    </div>
  );
}

