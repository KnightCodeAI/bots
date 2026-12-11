import type { ReactNode } from "react";
import { PLAN } from "@/content/pricing";

const INK = "#1b1b18";
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const ART = {
  computer: (
    <>
      <rect x="22" y="12" width="116" height="76" rx="10" fill="#fff" {...line} />
      <rect x="31" y="21" width="98" height="58" rx="5" fill="#d4e6ff" />
      <path d="M66 32h28a6 6 0 0 1 6 6c0 14-8 24-20 28-12-4-20-14-20-28a6 6 0 0 1 6-6z" fill="#19c18a" />
      <rect x="71" y="41" width="5.5" height="12" rx="2.75" fill="#fff" />
      <rect x="83.5" y="41" width="5.5" height="12" rx="2.75" fill="#fff" />
      <path d="M70 88l-4 14h28l-4-14" fill="#fff" {...line} />
      <rect x="54" y="101" width="52" height="7" rx="3.5" fill={INK} />
      <path d="M113 55v23l6-6 5 10 4.5-2-5-10h8.5z" fill="#fff" {...line} strokeWidth={2.5} />
    </>
  ),
  files: (
    <>
      <path d="M22 36a7 7 0 0 1 7-7h28l10 10h64a7 7 0 0 1 7 7v50a7 7 0 0 1-7 7H29a7 7 0 0 1-7-7z" fill="#f5b800" {...line} />
      <g transform="rotate(-8 64 46)">
        <rect x="38" y="20" width="56" height="52" rx="4" fill="#fff" {...line} />
        <path d="M48 34h34M48 44h26M48 54h30" {...line} strokeWidth={2.5} />
      </g>
      <g transform="rotate(7 98 44)">
        <rect x="72" y="18" width="52" height="52" rx="4" fill="#fff" {...line} />
        <rect x="82" y="28" width="32" height="22" rx="3" fill="#ff77b7" />
      </g>
      <path d="M18 56h124l-7 42a7 7 0 0 1-7 6H32a7 7 0 0 1-7-6z" fill="#ffcf2e" {...line} />
      <rect x="64" y="72" width="32" height="8" rx="4" fill="#fff" opacity="0.7" />
    </>
  ),
  routines: (
    <>
      <rect x="22" y="20" width="88" height="84" rx="10" fill="#fff" {...line} />
      <path d="M22 30a10 10 0 0 1 10-10h68a10 10 0 0 1 10 10v12H22z" fill="#ff5436" {...line} />
      <rect x="42" y="11" width="7" height="18" rx="3.5" fill={INK} />
      <rect x="83" y="11" width="7" height="18" rx="3.5" fill={INK} />
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => (
          <rect
            key={`${row}-${col}`}
            x={36 + col * 22}
            y={52 + row * 16}
            width="14"
            height="10"
            rx="3"
            fill={row === 1 && col === 1 ? "#19c18a" : "#efefea"}
          />
        )),
      )}
      <circle cx="116" cy="80" r="26" fill="#cbb8ff" {...line} />
      <path d="M116 64v16l11 7" {...line} strokeWidth={4} fill="none" />
      <path d="M134 50a30 30 0 0 1 6 10" {...line} fill="none" />
      <path d="M141 51l-1 9-8-3" {...line} fill="none" />
    </>
  ),
  memory: (
    <>
      <g transform="rotate(-9 58 60)">
        <rect x="24" y="28" width="66" height="66" rx="4" fill="#ff77b7" {...line} />
        <path d="M36 50h40M36 62h32" {...line} stroke="#fff" strokeWidth={3.5} />
      </g>
      <g transform="rotate(6 100 56)">
        <rect x="66" y="22" width="68" height="68" rx="4" fill="#ffcf2e" {...line} />
        <path d="M78 46h42M78 58h34M78 70h38" {...line} strokeWidth={3.5} />
      </g>
      <circle cx="100" cy="22" r="8" fill="#3d8bff" {...line} />
    </>
  ),
  chats: (
    <>
      <path d="M20 32a13 13 0 0 1 13-13h58a13 13 0 0 1 13 13v24a13 13 0 0 1-13 13H52L36 83V69h-3a13 13 0 0 1-13-13z" fill="#19c18a" {...line} />
      <circle cx="44" cy="44" r="4.5" fill="#fff" />
      <circle cx="62" cy="44" r="4.5" fill="#fff" />
      <circle cx="80" cy="44" r="4.5" fill="#fff" />
      <path d="M140 60a13 13 0 0 0-13-13H73a13 13 0 0 0-13 13v22a13 13 0 0 0 13 13h36l16 13V95h2a13 13 0 0 0 13-13z" fill="#3d8bff" {...line} />
      <path d="M76 66h44M76 78h30" {...line} stroke="#fff" strokeWidth={4} />
    </>
  ),
  padlock: (
    <>
      <path d="M56 56V42a24 24 0 0 1 48 0v14" fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" />
      <path d="M56 56V42a24 24 0 0 1 48 0v14" fill="none" stroke="#d9d9d1" strokeWidth={4} strokeLinecap="round" />
      <rect x="38" y="52" width="84" height="58" rx="13" fill="#ffcf2e" {...line} />
      <circle cx="80" cy="76" r="7.5" fill={INK} />
      <path d="M76.5 80h7l2 15h-11z" fill={INK} />
      <circle cx="122" cy="48" r="17" fill="#19c18a" {...line} />
      <path d="M114 48l6 6 10-11" {...line} stroke="#fff" strokeWidth={4} fill="none" />
    </>
  ),
  outside: (
    <>
      <rect x="18" y="28" width="98" height="68" rx="9" fill="#fff" {...line} />
      <path d="M22 33l45 33 45-33" fill="none" {...line} />
      <path d="M30 84h24M30 76h14" {...line} strokeWidth={2.5} stroke="#85857c" />
      <circle cx="118" cy="76" r="26" fill="#ff5436" {...line} />
      <rect x="102" y="71" width="32" height="10" rx="5" fill="#fff" />
    </>
  ),
  cloud: (
    <>
      <path d="M38 98h84a18 18 0 0 0 2-36 26 26 0 0 0-48-14 20 20 0 0 0-34 12 19 19 0 0 0-4 38z" fill="#fff" {...line} />
      <rect x="56" y="60" width="48" height="31" rx="5" fill="#d4e6ff" {...line} />
      <path d="M72 66h16a3 3 0 0 1 3 3c0 7-4 12-11 15-7-3-11-8-11-15a3 3 0 0 1 3-3z" fill="#19c18a" />
      <path d="M50 98h60" {...line} />
      <path d="M128 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffcf2e" {...line} strokeWidth={2} />
    </>
  ),
  toggles: (
    <>
      <rect x="24" y="22" width="80" height="36" rx="18" fill="#19c18a" {...line} />
      <circle cx="86" cy="40" r="13" fill="#fff" {...line} />
      <rect x="56" y="68" width="80" height="36" rx="18" fill="#efefea" {...line} />
      <circle cx="74" cy="86" r="13" fill="#fff" {...line} />
    </>
  ),
  ai: (
    <>
      <path d="M102 14c3 20 10 27 30 30-20 3-27 10-30 30-3-20-10-27-30-30 20-3 27-10 30-30z" fill="#7b5cff" {...line} />
      <path d="M132 76c1.5 9 5 12.5 14 14-9 1.5-12.5 5-14 14-1.5-9-5-12.5-14-14 9-1.5 12.5-5 14-14z" fill="#ffcf2e" {...line} strokeWidth={2.5} />
      <path d="M40 58V46M58 58V46" {...line} strokeWidth={5} />
      <rect x="30" y="56" width="38" height="28" rx="7" fill="#fff" {...line} />
      <path d="M49 84c0 16 22 20 34 8 8-8 14-14 24-12" fill="none" {...line} />
    </>
  ),
  key: (
    <>
      <path d="M50 38L88 22" {...line} strokeWidth={2.5} />
      <path d="M88 12h38a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H88l-10-14z" fill="#ff77b7" {...line} />
      <circle cx="90" cy="26" r="3" fill={INK} />
      <path d="M98 26h22" {...line} stroke="#fff" strokeWidth={3.5} />
      <circle cx="46" cy="62" r="22" fill="#ffcf2e" {...line} />
      <circle cx="40" cy="62" r="7" fill="#fafaf7" {...line} />
      <path d="M67 57h58v11h-9v11h-11V68h-9v8H86v-8H67z" fill="#ffcf2e" {...line} />
    </>
  ),
  limits: (
    <>
      <path d="M26 96a54 54 0 0 1 108 0" fill="none" stroke={INK} strokeWidth={20} strokeLinecap="round" />
      <path d="M26 96A54 54 0 0 1 107 49.2" fill="none" stroke="#19c18a" strokeWidth={13} />
      <path d="M107 49.2A54 54 0 0 1 134 96" fill="none" stroke="#ff5436" strokeWidth={13} />
      <path d="M80 96L60 58" {...line} strokeWidth={6} />
      <circle cx="80" cy="96" r="9" fill={INK} />
      <path d="M118 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffcf2e" {...line} strokeWidth={2} />
    </>
  ),
  price: (
    <g transform="rotate(-10 80 60)">
      <path d="M58 30h62a8 8 0 0 1 8 8v44a8 8 0 0 1-8 8H58L30 60z" fill="#ffcf2e" {...line} />
      <circle cx="48" cy="60" r="6" fill="#fafaf7" {...line} />
      <path d="M44 56C30 40 26 22 38 16" fill="none" {...line} strokeWidth={2.5} />
      <text x="92" y="71" textAnchor="middle" fontSize="30" fontWeight="800" fill={INK} fontFamily="var(--font-display)">
        ${PLAN.price}
      </text>
    </g>
  ),
  login: (
    <g transform="rotate(-5 80 60)">
      <rect x="32" y="16" width="96" height="88" rx="12" fill="#fff" {...line} />
      <circle cx="80" cy="36" r="9" fill="#7b5cff" {...line} strokeWidth={2.5} />
      <rect x="46" y="54" width="68" height="14" rx="7" fill="#efefea" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={56 + i * 10} cy="61" r="3" fill={INK} />
      ))}
      <rect x="46" y="76" width="68" height="16" rx="8" fill="#19c18a" />
    </g>
  ),
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof ART;

export function Art({ name, className }: { name: ArtName; className?: string }) {
  return (
    <svg viewBox="0 0 160 120" aria-hidden="true" className={className} style={{ filter: "drop-shadow(0 5px 0 rgb(27 27 24 / 0.1))" }}>
      {ART[name]}
    </svg>
  );
}
