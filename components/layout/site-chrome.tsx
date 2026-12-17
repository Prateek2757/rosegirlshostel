"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FloatingCta } from "@/components/layout/floating-cta";

const STANDALONE_PREFIXES = [
  "/login",
  "/verify-email",
  "/change-password",
  "/forgot-password",
  "/auth",
  "/admin",
  "/student",
  "/guardian",
];

/** Renders the public header, footer, and floating CTA except on auth and portal routes. */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isStandalone = STANDALONE_PREFIXES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (isStandalone) {
    return (
      <main id="main" className="flex-1">
        {children}
      </main>
    );
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <FloatingCta />
    </>
  );
}
