"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BedDouble,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileText,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquareWarning,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

export type PortalIconName =
  | "dashboard"
  | "enquiries"
  | "admissions"
  | "rooms"
  | "residents"
  | "billing"
  | "operations"
  | "complaints"
  | "settings"
  | "fees"
  | "leave"
  | "notices"
  | "requests"
  | "profile";

const ICONS: Record<PortalIconName, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  enquiries: UserCheck,
  admissions: ClipboardCheck,
  rooms: BedDouble,
  residents: Users,
  billing: CreditCard,
  operations: UtensilsCrossed,
  complaints: MessageSquareWarning,
  settings: Settings,
  fees: FileText,
  leave: Building2,
  notices: UtensilsCrossed,
  requests: ClipboardCheck,
  profile: ShieldCheck,
};

export interface PortalNavItem {
  label: string;
  href: string;
  icon: PortalIconName;
}

interface PortalShellProps {
  portalTitle: string;
  userName: string;
  userRole: string;
  branchName?: string;
  navItems: PortalNavItem[];
  children: ReactNode;
}

export function PortalShell({
  portalTitle,
  userName,
  userRole,
  branchName,
  navItems,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isBusy: signingOut, run } = useBusyAction();
  const [signedOut, setSignedOut] = useState(false);

  async function handleSignOut() {
    if (signedOut) return;
    await run("signout", async () => {
      await fetch("/api/auth/signout", { method: "POST" });
      setSignedOut(true);
      router.push("/login");
      router.refresh();
    });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FFFDF8] p-4 dark:bg-[#171318]">
      <div>
        <Link
          href="/"
          className="flex items-center gap-3 rounded-2xl border border-[#FCEBF1] bg-white p-3 shadow-xs dark:border-white/10 dark:bg-card"
        >
          <Image
            src="/icon.png"
            alt="Rose Girls Hostel"
            width={36}
            height={36}
            className="size-9 rounded-xl object-cover"
          />
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-bold text-[#B80B45] dark:text-[#f472a1]">
              Rose Girls Hostel
            </p>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              {portalTitle}
            </p>
          </div>
        </Link>

        {branchName && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-[#FCEBF1]/70 px-3 py-2 text-xs font-medium text-[#7a1640] dark:bg-secondary dark:text-secondary-foreground">
            <span>Branch</span>
            <span className="font-semibold">{branchName}</span>
          </div>
        )}

        <nav className="mt-5 space-y-1" aria-label={`${portalTitle} navigation`}>
          {navItems.map((item) => {
            const Icon = ICONS[item.icon];
            const active =
              pathname === item.href ||
              (item.href !== "/admin" &&
                item.href !== "/student" &&
                item.href !== "/guardian" &&
                pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#B80B45] text-white shadow-soft dark:bg-[#e91e63]"
                    : "text-foreground/80 hover:bg-[#FCEBF1] hover:text-[#7a1640] dark:hover:bg-secondary",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-2 border-t border-[#f3c6d5]/70 pt-4 dark:border-white/10">
        <div className="rounded-xl bg-muted/70 px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-foreground">{userName}</p>
          <p className="truncate text-[11px] font-medium text-[#B80B45] dark:text-[#f472a1]">
            {userRole}
          </p>
        </div>

        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm" className="flex-1">
            <Link href="/">
              <Home className="size-3.5" aria-hidden="true" /> Website
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={signingOut || signedOut}
            onClick={() => void handleSignOut()}
            className="flex-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            {signingOut || signedOut ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-3.5" aria-hidden="true" />
            )}
            {signingOut || signedOut ? "Signing out..." : "Sign out"}
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-svh bg-[#FFFDF8] text-foreground dark:bg-[#121014]">
      {/* Desktop sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-[#f3c6d5]/70 lg:block dark:border-white/10">
        <div className="sticky top-0 h-svh overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 border-r bg-[#FFFDF8] shadow-xl dark:bg-[#171318]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute top-3 right-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            >
              <X className="size-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#f3c6d5]/60 bg-[#FFFDF8]/90 px-4 backdrop-blur-md lg:hidden dark:border-white/10 dark:bg-[#171318]/90">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open portal menu"
            className="inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm font-medium"
          >
            <Menu className="size-4" />
            <span>{portalTitle}</span>
          </button>
          <span className="truncate text-xs font-semibold text-[#B80B45]">{userName}</span>
        </header>

        <div className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</div>
      </div>
    </div>
  );
}

