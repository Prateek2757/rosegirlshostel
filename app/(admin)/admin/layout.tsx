import type { ReactNode } from "react";
import { requireAdminPage } from "@/src/lib/auth/guards";
import { PortalShell, type PortalNavItem } from "@/components/portal/portal-shell";
import { RoleCode } from "@/src/generated/prisma/client";

export const dynamic = "force-dynamic";

function buildAdminNav(roles: RoleCode[]): PortalNavItem[] {
  const isOwnerOrManager = roles.some((r) => r === RoleCode.OWNER || r === RoleCode.MANAGER);
  const isAccountant = roles.includes(RoleCode.ACCOUNTANT);
  const isWarden = roles.includes(RoleCode.WARDEN);
  const isKitchen = roles.includes(RoleCode.KITCHEN_MAINTENANCE);

  const items: PortalNavItem[] = [
    { label: "Overview", href: "/admin", icon: "dashboard" },
  ];

  if (isOwnerOrManager || isWarden) {
    items.push({ label: "Enquiries & Visits", href: "/admin/enquiries", icon: "enquiries" });
  }
  if (isOwnerOrManager) {
    items.push({ label: "Admissions", href: "/admin/admissions", icon: "admissions" });
    items.push({ label: "Rooms & Beds", href: "/admin/rooms", icon: "rooms" });
  }
  if (isOwnerOrManager || isWarden) {
    items.push({ label: "Students & Parents", href: "/admin/residents", icon: "residents" });
  }
  if (isOwnerOrManager || isAccountant) {
    items.push({ label: "Fees & Accounting", href: "/admin/billing", icon: "billing" });
  }
  if (isOwnerOrManager || isWarden || isKitchen) {
    items.push({ label: "Operations & Menu", href: "/admin/operations", icon: "operations" });
    items.push({ label: "Complaints & Tickets", href: "/admin/complaints", icon: "complaints" });
  }
  if (isOwnerOrManager || isAccountant) {
    items.push({ label: "Staff, Roles & Audit", href: "/admin/settings", icon: "settings" });
  }

  return items;
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const identity = await requireAdminPage();
  const navItems = buildAdminNav(identity.roles);

  return (
    <PortalShell
      portalTitle="Admin Panel"
      userName={identity.name}
      userRole={identity.roles.join(" · ")}
      branchName={identity.activeBranchName}
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}

