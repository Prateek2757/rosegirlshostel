import type { ReactNode } from "react";
import { requireGuardianPage } from "@/src/lib/auth/guards";
import { PortalShell, type PortalNavItem } from "@/components/portal/portal-shell";

export const dynamic = "force-dynamic";

const GUARDIAN_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/guardian", icon: "dashboard" },
  { label: "Fees & Receipts", href: "/guardian/fees", icon: "fees" },
  { label: "Leave Updates", href: "/guardian/leave", icon: "leave" },
  { label: "Menu & Notices", href: "/guardian/notices", icon: "notices" },
];

export default async function GuardianLayout({ children }: { children: ReactNode }) {
  const { identity, guardian } = await requireGuardianPage();

  return (
    <PortalShell
      portalTitle="Guardian Portal"
      userName={guardian?.name ?? identity.name}
      userRole="Authorized Guardian"
      branchName={identity.activeBranchName}
      navItems={GUARDIAN_NAV}
    >
      {children}
    </PortalShell>
  );
}

