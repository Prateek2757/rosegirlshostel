import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/lib/data/site";
import { BloomFlowerIcon, Sparkle3DIcon } from "@/components/auth/login-icons";

interface AuthShellProps {
  heading: string;
  subtitle: string;
  children: ReactNode;
}

/** Shared 3D clay illustration frame and two-column layout for login and signup pages. */
export function AuthShell({ heading, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative flex min-h-svh w-full items-center justify-center bg-[#f6f3f8] p-3 text-[#3d354b] sm:p-6 md:p-8">
      <div className="relative w-full max-w-[1040px] overflow-hidden rounded-[24px] bg-[#fbf4ee] shadow-[0_24px_60px_-15px_rgba(62,45,86,0.14),0_4px_18px_-4px_rgba(62,45,86,0.06)] sm:rounded-[28px] md:min-h-[670px] lg:min-h-[700px]">
        {/* Desktop/Tablet full-bleed 3D clay illustration background */}
        <div className="pointer-events-none absolute inset-0 hidden md:block">
          <Image
            src="/images/login-scene.jpg"
            alt="Cozy 3D illustration of a resident studying at her desk with a laptop and warm drink"
            fill
            priority
            sizes="(max-width: 1080px) 100vw, 1040px"
            className="object-cover object-left-bottom"
          />
        </div>

        {/* Content layer */}
        <div className="relative z-10 flex h-full flex-col justify-between md:min-h-[670px] md:flex-row md:items-stretch lg:min-h-[700px]">
          {/* Left column: Brand + Welcome message (+ mobile illustration) */}
          <div className="flex flex-1 flex-col justify-between px-6 pt-6 pb-4 sm:px-8 sm:pt-7 md:px-9 md:py-7 lg:px-10 lg:py-8">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 rounded-xl transition-opacity hover:opacity-85"
              >
                <BloomFlowerIcon className="size-8 shrink-0" />
                <span className="font-heading text-[18px] font-semibold tracking-[-0.015em] text-[#554a66]">
                  {site.name}
                </span>
              </Link>

              <div className="mt-6 md:mt-5 lg:mt-6">
                <h1 className="flex items-center gap-2 font-heading text-[28px] leading-tight font-bold tracking-[-0.02em] text-[#3d334c] md:text-[31px] lg:text-[33px]">
                  <span>{heading}</span>
                  <Sparkle3DIcon className="size-7 shrink-0 -rotate-6 md:size-8" />
                </h1>
                <p className="mt-2 max-w-[265px] text-[14.5px] leading-[1.45] font-medium text-[#5f556e]">
                  {subtitle}
                </p>
              </div>
            </div>

            {/* Mobile-only compact illustration preview */}
            <div className="relative mt-5 aspect-[4/3] w-full overflow-hidden rounded-[18px] md:hidden">
              <Image
                src="/images/login-scene.jpg"
                alt="Cozy 3D illustration of a resident studying at her desk"
                fill
                priority
                sizes="(max-width: 767px) 100vw, 1px"
                className="object-cover object-left-bottom"
              />
            </div>
          </div>

          {/* Right column: Elevated white auth card */}
          <div className="flex w-full shrink-0 items-stretch justify-center p-4 pt-2 sm:p-6 md:w-[405px] md:p-6 md:pl-2 lg:w-[436px] lg:p-7 lg:pl-2">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

