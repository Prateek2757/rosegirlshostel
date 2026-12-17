import { requireGuardianPage } from "@/src/lib/auth/guards";
import { FeesPanel } from "@/components/portal/fees-panel";

export const dynamic = "force-dynamic";

export default async function GuardianFeesPage() {
  const { links } = await requireGuardianPage();
  const hasBillingAccess = links.some((l) => l.billing);

  if (!hasBillingAccess) {
    return (
      <div className="rounded-2xl border bg-white p-8 text-center shadow-xs">
        <h1 className="font-heading text-xl font-bold">Billing Access Not Authorized</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your linked student or hostel administrator has not enabled billing access on this guardian
          link.
        </p>
      </div>
    );
  }

  return <FeesPanel title="Linked Student Fees & Receipts" />;
}

