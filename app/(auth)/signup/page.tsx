import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/data/site";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata = pageMetadata({
  title: "Sign up",
  description: `Create your ${site.name} resident account.`,
  path: "/signup",
});

export default function SignupPage() {
  return (
    <AuthShell
      heading="Join us today!"
      subtitle="Create an account to start your journey and get settled in."
    >
      <SignupForm />
    </AuthShell>
  );
}

