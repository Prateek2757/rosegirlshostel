import { redirect } from "next/navigation";
import { requirePageIdentity } from "@/src/lib/auth/guards";
import { resolvePortalHome } from "@/src/lib/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const identity = await requirePageIdentity("/change-password", {
    allowPasswordChangePending: true,
  });

  if (!identity.mustChangePassword) {
    redirect(resolvePortalHome(identity));
  }

  return (
    <AuthShell
      heading="First-time setup"
      subtitle="Change your temporary password to activate your portal."
    >
      <ChangePasswordForm userName={identity.name} />
    </AuthShell>
  );
}

