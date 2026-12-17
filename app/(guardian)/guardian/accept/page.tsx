import { requirePageIdentity } from "@/src/lib/auth/guards";
import { PortalShell } from "@/components/portal/portal-shell";
import { GuardianAcceptClient } from "@/components/portal/guardian-accept-client";

export const dynamic = "force-dynamic";

export default async function GuardianAcceptPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const nextPath = token ? `/guardian/accept?token=${encodeURIComponent(token)}` : "/guardian/accept";
  const identity = await requirePageIdentity(nextPath);

  return (
    <PortalShell
      portalTitle="Guardian Onboarding"
      userName={identity.name}
      userRole="Guardian Verification"
      branchName={identity.activeBranchName}
      navItems={[{ label: "Verify Invitation", href: "/guardian/accept", icon: "profile" }]}
    >
      <div className="mx-auto max-w-lg py-8">
        {!token ? (
          <div className="rounded-2xl border bg-white p-6 text-center shadow-soft">
            <h1 className="font-heading text-xl font-bold">Missing Invitation Token</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Please open the single-use invitation link provided by the student or hostel admin.
            </p>
          </div>
        ) : (
          <GuardianAcceptClient token={token} defaultPhone={identity.phone ?? ""} />
        )}
      </div>
    </PortalShell>
  );
}

