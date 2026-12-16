import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/data/site";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = pageMetadata({
  title: "Log in",
  description: `Log in to your ${site.name} resident account.`,
  path: "/login",
});

export default function LoginPage() {
  return (
    <AuthShell
      heading="Welcome back!"
      subtitle="Log in to continue your journey and get things done."
    >
      <LoginForm />
    </AuthShell>
  );
}
