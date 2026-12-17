import type { SVGProps } from "react";

/** 3D clay-style 6-petal lavender flower mark matching the login header icon. */
export function BloomFlowerIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <radialGradient id="petalGrad" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#c4a8ff" />
          <stop offset="55%" stopColor="#9b77f2" />
          <stop offset="100%" stopColor="#7a56d6" />
        </radialGradient>
        <radialGradient id="centerGrad" cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ede4ff" />
        </radialGradient>
        <filter id="flowerShadow" x="-15%" y="-10%" width="130%" height="135%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#6a48c4" floodOpacity="0.28" />
        </filter>
      </defs>
      <g filter="url(#flowerShadow)">
        <circle cx="20" cy="10" r="6.6" fill="url(#petalGrad)" />
        <circle cx="28.7" cy="15" r="6.6" fill="url(#petalGrad)" />
        <circle cx="28.7" cy="25" r="6.6" fill="url(#petalGrad)" />
        <circle cx="20" cy="30" r="6.6" fill="url(#petalGrad)" />
        <circle cx="11.3" cy="25" r="6.6" fill="url(#petalGrad)" />
        <circle cx="11.3" cy="15" r="6.6" fill="url(#petalGrad)" />
        <circle cx="20" cy="20" r="6.2" fill="url(#centerGrad)" />
      </g>
    </svg>
  );
}

/** 3D puffy golden four-point sparkle next to the welcome headline. */
export function Sparkle3DIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <radialGradient id="sparkleGold" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#fff099" />
          <stop offset="45%" stopColor="#ffd24c" />
          <stop offset="100%" stopColor="#ebb025" />
        </radialGradient>
        <filter id="sparkleShadow" x="-15%" y="-15%" width="135%" height="135%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#c78a14" floodOpacity="0.28" />
        </filter>
      </defs>
      <path
        d="M19.2 3.5C19.8 1.9 21.8 2.1 22.1 3.8L23.5 11.4C23.8 12.7 24.8 13.7 26.1 14L33.2 15.6C34.9 16 35 18.2 33.4 18.8L26.2 21.3C25 21.7 24 22.7 23.6 23.9L21.1 31.4C20.5 33.1 18.2 33 17.8 31.3L15.9 23.7C15.6 22.5 14.6 21.5 13.4 21.1L5.8 18.8C4.1 18.3 4.2 16 5.9 15.6L13.5 13.7C14.7 13.4 15.7 12.4 16.1 11.2L19.2 3.5Z"
        fill="url(#sparkleGold)"
        filter="url(#sparkleShadow)"
      />
    </svg>
  );
}

/** Glossy 3D purple heart icon used in the card subtitle. */
export function PurpleHeart3DIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <radialGradient id="heartPurple" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#c5a6ff" />
          <stop offset="55%" stopColor="#946ee8" />
          <stop offset="100%" stopColor="#724dc9" />
        </radialGradient>
      </defs>
      <path
        d="M12 20.6C11.7 20.6 11.4 20.5 11.1 20.3C6.8 17.3 3.2 13.8 3.2 9.2C3.2 6.3 5.5 4 8.3 4C10 4 11.4 4.8 12 6C12.6 4.8 14 4 15.7 4C18.5 4 20.8 6.3 20.8 9.2C20.8 13.8 17.2 17.3 12.9 20.3C12.6 20.5 12.3 20.6 12 20.6Z"
        fill="url(#heartPurple)"
      />
      <ellipse
        cx="7.7"
        cy="7.8"
        rx="1.6"
        ry="0.9"
        transform="rotate(-30 7.7 7.8)"
        fill="white"
        fillOpacity="0.45"
      />
    </svg>
  );
}

/** Official multi-color Google G icon. */
export function GoogleLogoIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...props}>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

/** Official 4-tile Microsoft logo icon. */
export function MicrosoftLogoIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 21 21" className={className} aria-hidden="true" {...props}>
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

