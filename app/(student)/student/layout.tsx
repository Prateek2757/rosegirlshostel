import type { ReactNode } from "react";
import { requireStudentPage } from "@/src/lib/auth/guards";
import { PortalShell, type PortalNavItem } from "@/components/portal/portal-shell";

export const dynamic = "force-dynamic";

const STUDENT_NAV: PortalNavItem[] = [
  { label: "Dashboard & Room", href: "/student", icon: "dashboard" },
  { label: "Fees & Receipts", href: "/student/fees", icon: "fees" },
  { label: "Leave & Attendance", href: "/student/leave", icon: "leave" },
  { label: "Complaints & Requests", href: "/student/requests", icon: "requests" },
  { label: "Menu & Notices", href: "/student/notices", icon: "notices" },
  { label: "Profile & Privacy", href: "/student/profile", icon: "profile" },
];

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const { identity, student } = await requireStudentPage();

  return (
    <PortalShell
      portalTitle="Student Portal"
      userName={student.legalName}
      userRole={`Resident · ${student.status}`}
      branchName={identity.activeBranchName}
      navItems={STUDENT_NAV}
    >
      {children}
    </PortalShell>
  );
}

