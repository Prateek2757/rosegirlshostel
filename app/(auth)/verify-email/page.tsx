import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/data/site";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata = pageMetadata({
  title: "Verify Email",
  description: `Verify your ${site.name} email with OTP or verification link.`,
  path: "/verify-email",
});

export default function VerifyEmailPage() {
  return (
    <AuthShell
      heading="Verify your email"
      subtitle="Confirm your email using the link or 6-digit OTP sent to your inbox."
    >
      <Suspense fallback={<div className="h-[520px] w-full rounded-[24px] bg-white/90" />}>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  );
}

