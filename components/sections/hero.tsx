"use client";

import Link from "next/link";
import { site } from "@/lib/data/site";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BedDouble,
  CalendarCheck,
  GraduationCap,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Utensils,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import Image from "next/image";

type Node = {
  label: string;
  icon: LucideIcon;
  x: number;
  y: number;
  lightColor: string;
  darkColor: string;
};

type Line = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

// The SVG and its icon overlays use the same viewBox coordinates,
// so the connecting lines stay attached when the container resizes.
const desktopNodes: Node[] = [
  {
    icon: ShieldCheck,
    label: "24/7 security",
    x: 168,
    y: 48,
    lightColor: "#397C63",
    darkColor: "#A5D6BD",
  },
  {
    icon: GraduationCap,
    label: "A place to grow",
    x: 72,
    y: 184,
    lightColor: "#7160B0",
    darkColor: "#BEAFFA",
  },
  {
    icon: Utensils,
    label: "Homemade meals",
    x: 288,
    y: 244,
    lightColor: "#B36943",
    darkColor: "#F0B394",
  },
  {
    icon: HeartHandshake,
    label: "Caring community",
    x: 168,
    y: 332,
    lightColor: "#B34372",
    darkColor: "#FFB2CC",
  },
  {
    icon: BedDouble,
    label: "Comfortable rooms",
    x: 1032,
    y: 48,
    lightColor: "#426EB2",
    darkColor: "#A9C5FF",
  },
  {
    icon: Wifi,
    label: "High-speed Wi-Fi",
    x: 1128,
    y: 184,
    lightColor: "#7160B0",
    darkColor: "#BEAFFA",
  },
  {
    icon: MapPin,
    label: "Connected location",
    x: 912,
    y: 244,
    lightColor: "#397C63",
    darkColor: "#A5D6BD",
  },
  {
    icon: CalendarCheck,
    label: "Everyday support",
    x: 1032,
    y: 332,
    lightColor: "#B36943",
    darkColor: "#F0B394",
  },
];

const desktopLines: Line[] = [
  { x1: 168, y1: 48, x2: 1032, y2: 48 },
  { x1: 168, y1: 332, x2: 168, y2: 48 },
  { x1: 1032, y1: 332, x2: 1032, y2: 48 },
  { x1: 72, y1: 184, x2: 550, y2: 184 },
  { x1: 1128, y1: 184, x2: 650, y2: 184 },
  { x1: 600, y1: 48, x2: 600, y2: 136 },
  { x1: 288, y1: 244, x2: 288, y2: 184 },
  { x1: 912, y1: 244, x2: 912, y2: 184 },
];

// A deliberate mobile diagram, not a squashed desktop graphic.
const mobileNodes: Node[] = [
  { ...desktopNodes[0], x: 36, y: 42 },
  { ...desktopNodes[1], x: 36, y: 142 },
  { ...desktopNodes[2], x: 91, y: 238 },
  { ...desktopNodes[3], x: 36, y: 238 },
  { ...desktopNodes[4], x: 324, y: 42 },
  { ...desktopNodes[5], x: 324, y: 142 },
  { ...desktopNodes[6], x: 269, y: 238 },
  { ...desktopNodes[7], x: 324, y: 238 },
];

const mobileLines: Line[] = [
  { x1: 36, y1: 42, x2: 324, y2: 42 },
  { x1: 36, y1: 238, x2: 36, y2: 42 },
  { x1: 324, y1: 238, x2: 324, y2: 42 },
  { x1: 36, y1: 142, x2: 140, y2: 142 },
  { x1: 324, y1: 142, x2: 220, y2: 142 },
  { x1: 180, y1: 42, x2: 180, y2: 103 },
  { x1: 91, y1: 238, x2: 91, y2: 142 },
  { x1: 269, y1: 238, x2: 269, y2: 142 },
];

function ConnectionDiagram({
  mobile = false,
  reducedMotion = false,
}: {
  mobile?: boolean;
  reducedMotion?: boolean;
}) {
  const width = mobile ? 360 : 1200;
  const height = mobile ? 280 : 380;
  const nodes = mobile ? mobileNodes : desktopNodes;
  const lines = mobile ? mobileLines : desktopLines;
  const hub = mobile ? { x: 180, y: 142 } : { x: 600, y: 184 };

  return (
    <div
      className={`relative mx-auto w-full ${
        mobile
          ? "aspect-[360/280] max-w-[430px]"
          : "aspect-[1200/380] max-w-[1200px]"
      }`}
      role="img"
      aria-label="Rose Girls Hostel connects secure rooms, educational opportunities, homemade meals, caring community, Wi-Fi, and everyday support."
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden="true"
      >
        {lines.map((line, i) => (
          <g key={i}>
            {/* Soft base track, plus the thin rose-violet connection. */}
            <path
              d={`M${line.x1} ${line.y1} L${line.x2} ${line.y2}`}
              className="stroke-[#F4E5EB] dark:stroke-[#29222D]"
              strokeWidth={mobile ? 5 : 7}
              strokeLinecap="round"
            />
            <path
              d={`M${line.x1} ${line.y1} L${line.x2} ${line.y2}`}
              className="stroke-[#C997B7] dark:stroke-[#906E9A]"
              strokeWidth="2"
              strokeOpacity=".8"
              strokeLinecap="round"
            />
            {!reducedMotion && (
              <motion.circle
                r={mobile ? 2.4 : 2.8}
                className="fill-[#C24D80] dark:fill-[#FFE2F1]"
                style={{ filter: "drop-shadow(0 0 5px #E58DB8)" }}
                initial={{ cx: line.x1, cy: line.y1, opacity: 0 }}
                animate={{
                  cx: [line.x1, line.x2],
                  cy: [line.y1, line.y2],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: 4.7 + i * 0.28,
                  delay: -(i * 0.85),
                  ease: "linear",
                  repeat: Infinity,
                }}
              />
            )}
          </g>
        ))}

        {!mobile && (
          <g
            className="stroke-[#D7BDD0] dark:stroke-[#514656]"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity=".75"
          >
            <path d="M315 39 V57 M460 39 V57 M850 39 V57 M985 39 V57" />
            <path d="M260 175 V193 M390 175 V193 M810 175 V193 M940 175 V193" />
            <path d="M159 115 H177 M159 267 H177 M1023 115 H1041 M1023 267 H1041" />
          </g>
        )}
      </svg>

      {!mobile && (
        <>
          <span className="absolute left-[35%] top-[12.6%] z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F0D9E3] bg-white px-3 py-1.5 text-[11px] text-[#816777] shadow-sm dark:border-white/10 dark:bg-[#211A24] dark:text-[#CEB8CA]">
            Peace of mind
          </span>
          <span className="absolute left-[65%] top-[12.6%] z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F0D9E3] bg-white px-3 py-1.5 text-[11px] text-[#816777] shadow-sm dark:border-white/10 dark:bg-[#211A24] dark:text-[#CEB8CA]">
            Everything connected
          </span>
          <span className="absolute left-[35%] top-[67%] -translate-x-1/2 text-xs text-[#927D89] dark:text-[#A798A5]">
            A little more like home
          </span>
          <span className="absolute left-[65%] top-[67%] -translate-x-1/2 text-xs text-[#927D89] dark:text-[#A798A5]">
            Space for what&apos;s next
          </span>
        </>
      )}

      {nodes.map(({ icon: Icon, label, x, y, lightColor, darkColor }) => (
        <div
          key={label}
          title={label}
          className="group absolute z-20 -translate-x-1/2 -translate-y-1/2"
          style={
            {
              left: `${(x / width) * 100}%`,
              top: `${(y / height) * 100}%`,
              "--node-light": lightColor,
              "--node-dark": darkColor,
            } as CSSProperties
          }
        >
          <div
            className={`flex items-center justify-center border border-[#F1DCE5] bg-white text-[var(--node-light)] shadow-[0_8px_26px_rgba(139,63,100,0.10)] transition-transform duration-300 group-hover:-translate-y-1 dark:border-white/10 dark:bg-[#211D25] dark:text-[var(--node-dark)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.25)] ${
              mobile
                ? "size-10 rounded-xl"
                : "size-11 rounded-[15px] md:size-14 md:rounded-[17px]"
            }`}
          >
            <Icon className="size-[48%]" strokeWidth={1.8} aria-hidden="true" />
          </div>
        </div>
      ))}

      <div
        className="absolute z-30 -translate-x-1/2 -translate-y-1/2"
        style={{
          left: `${(hub.x / width) * 100}%`,
          top: `${(hub.y / height) * 100}%`,
        }}
      >
        <div
          className={`flex items-center justify-center overflow-hidden rounded-[23px] border border-[#F5BED3] bg-linear-to-br from-[#f6ebf0] via-[#eec6d7] to-[#cf82a6] shadow-[0_10px_45px_rgba(194,77,128,0.25)] dark:border-[#F3B6D2]/30  dark:shadow-[0_0_65px_rgba(216,111,157,0.20)] ${
            mobile ? "size-[72px]" : "size-[88px]"
          }`}
        >
          <Image
            src="/images/hostelogowithouttext.png"
            alt="Rose Girls Hostel Logo"
            width={98}
            height={88}
            priority
            className="h-full w-full  scale-125 object-cover"
          />
        </div>
        <span
          className={`absolute left-1/2 top-full mt-3 -translate-x-1/2 whitespace-nowrap font-semibold tracking-[0.15em] text-[#A83F72] dark:text-[#F0B4CE] ${
            mobile ? "text-[9px]" : "text-[11px]"
          }`}
        >
          ROSE GIRLS HOSTEL
        </span>
      </div>
    </div>
  );
}

export function Hero() {
  const reducedMotion = Boolean(useReducedMotion());
  const reveal = (delay: number) => ({
    initial: reducedMotion ? false : { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay, ease: "easeOut" as const },
  });

  return (
    <section
      className="relative isolate overflow-hidden bg-[#FFFAFC] text-[#2D222B] transition-colors duration-300 dark:bg-[#100D13] dark:text-[#FAF2F7]"
      aria-labelledby="hero-heading"
    >
      {/* A faint blush glow instead of a flat white background. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_72%,rgba(238,156,190,0.16),transparent_62%)] dark:bg-[radial-gradient(ellipse_at_50%_75%,rgba(186,74,132,0.13),transparent_62%)]" />
      <div className="pointer-events-none absolute left-1/2 top-[-290px] h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[#FFEAF2]/60 blur-[100px] dark:bg-[#7C2D56]/10" />

      <div className="relative mx-auto max-w-[1360px] px-5 pb-14 pt-28 text-center sm:px-8 sm:pt-32 md:px-10 md:pb-20 md:pt-20">
        <motion.p
          {...reveal(0)}
          className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#F0D7E2] bg-white/75 px-4 py-1.5 text-[10px] font-medium tracking-[0.18em] text-[#85566F] shadow-[0_3px_14px_rgba(170,86,128,0.05)] dark:border-[#75425D]/50 dark:bg-white/[0.04] dark:text-[#EDC3D5] sm:text-xs"
        >
          <span className="size-1.5 rounded-full bg-[#CE6B97] shadow-[0_0_10px_#ECA4C1]" />
          ROSE GIRLS HOSTEL · MID BANESHWOR
        </motion.p>

        <motion.h1
          {...reveal(0.08)}
          id="hero-heading"
          className="mx-auto max-w-[1040px] text-balance font-sans text-[clamp(2rem,4vw,5rem)] font-medium leading-[1.07] tracking-[-0.065em]"
        >
          Girls hostel in Kathmandu.
          <br />
          <span className="text-[#C24D80] dark:text-[#F0A8C7]">A place to belong.</span>
        </motion.h1>

        <motion.p
          {...reveal(0.16)}
          className="mx-auto mt-7 max-w-[540px] text-sm leading-7 text-[#766773] dark:text-[#B6A9B3] sm:text-[17px]"
        >
          Monthly accommodation for female college and +2 students on Devkota
          Sadak, Mid Baneshwor. Ask for current fees and room photos, then arrange
          a visit with your family before deciding.
        </motion.p>

        <motion.div
          {...reveal(0.24)}
          className="mt-8 flex flex-wrap items-center justify-center gap-3"
        >
          <Link
            href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Namaste! Please send the current monthly fees, deposit, included meals and available room photos at Rose Girls Hostel.")}`}
            className="group inline-flex min-h-10 items-center gap-3 rounded-full bg-[#B84075] px-6 text-sm font-medium text-white shadow-[0_8px_25px_rgba(184,64,117,0.18)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#9E2B60] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CE6B97] dark:bg-[#F0A7C6] dark:text-[#301B29] dark:hover:bg-[#FFD0E3]"
          >
            Get fees & room photos
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <Link
            href="/book"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#EBCBD9] bg-white/85 px-6 text-sm font-medium text-[#633F54] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#DFA8C0] hover:bg-[#FFF2F7] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CE6B97] dark:border-white/15 dark:bg-white/[0.05] dark:text-[#FAEDF5] dark:hover:border-[#EBA6C4]/45 dark:hover:bg-white/10"
          >
            Book a hostel visit
          </Link>
        </motion.div>

        <motion.div
          {...reveal(0.36)}
          className="mx-auto pt-2 hidden w-full max-w-[1200px] md:block "
        >
          <ConnectionDiagram reducedMotion={reducedMotion} />
        </motion.div>
        <motion.div
          {...reveal(0.36)}
          className="mx-auto mt-12 block w-full md:hidden"
        >
          <ConnectionDiagram mobile reducedMotion={reducedMotion} />
        </motion.div>

        <motion.p
          {...reveal(0.44)}
          className="mt-8 flex flex-wrap items-center justify-center gap-2 text-xs text-[#9A8492] dark:text-[#A89AA5] md:mt-2"
        >
          <MapPin
            className="size-3.5 text-[#BD5F8A] dark:text-[#E5A2C1]"
            aria-hidden="true"
          />
          {site.address.street}, {site.address.city}
          <span className="mx-1 text-[#E7CDD8] dark:text-white/20">/</span>A
          little closer to home.
        </motion.p>
      </div>
    </section>
  );
}
