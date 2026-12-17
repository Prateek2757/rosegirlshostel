import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { SiteChrome } from "@/components/layout/site-chrome";
import { HostelJsonLd } from "@/components/shared/json-ld";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <body className="flex min-h-full flex-col">
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <SiteChrome>{children}</SiteChrome>
      </ThemeProvider>
      <HostelJsonLd />
    </body>
  );
}
