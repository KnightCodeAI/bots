import type { ReactNode } from "react";

export type IconName =
  | "table"
  | "envelope"
  | "plane"
  | "form"
  | "moon"
  | "calendar"
  | "umbrella"
  | "paw"
  | "terminal"
  | "merge"
  | "bug"
  | "notes"
  | "palette"
  | "video"
  | "target"
  | "key"
  | "card"
  | "menu"
  | "close";

const ICONS: Record<IconName, ReactNode> = {
  table: <path d="M7 3v7m-2-7v5a2 2 0 0 0 4 0V3M7 10v11M18 3c-2.5 1.5-3.5 4-3.5 7.5H18V21" />,
  envelope: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  plane: <path d="m3 13 4.5 1.5L10 20l2-1-1-5 5-3.5 3.5 2 1-1.5-2.5-3 .5-3.5c.3-1.6-1.4-2.4-2.6-1.3L13 7.5 8 6l-1.5 1 3.5 3L6 12.5 4 11.5z" />,
  form: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v4h4M9 12h7M9 16h5" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.8 6.8 0 0 0 20 14.5z" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18M8 3v4m8-4v4" />
    </>
  ),
  umbrella: <path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9zm0 9v6.5a2 2 0 0 0 4 0" />,
  paw: (
    <>
      <circle cx="6.5" cy="10" r="1.8" />
      <circle cx="10" cy="5.8" r="1.8" />
      <circle cx="14.5" cy="5.8" r="1.8" />
      <circle cx="18" cy="10" r="1.8" />
      <path d="M12.2 11c-2.7 0-5.7 4-5.7 6.4 0 2.2 2.6 2.3 5.7 1.4 3.1.9 5.7.8 5.7-1.4 0-2.4-3-6.4-5.7-6.4z" />
    </>
  ),
  terminal: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="m7 9 3 3-3 3m6 0h4" />
    </>
  ),
  merge: (
    <>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="18" r="2.2" />
      <path d="M6 8.2v7.6M18 15.8V10a3 3 0 0 0-3-3h-4m2-2.5L10.5 7 13 9.5" />
    </>
  ),
  bug: (
    <>
      <rect x="8" y="7" width="8" height="13" rx="4" />
      <path d="M12 11v9M4 13h4m8 0h4M5 8l3 2m11-2-3 2M5 19l3-2m11 2-3-2M10 7 9 4m5 3 1-3" />
    </>
  ),
  notes: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2.5" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.9-.8 1.9-1.8 0-.5-.2-.9-.5-1.3a1.8 1.8 0 0 1 1.3-3H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z" />
      <circle cx="7.5" cy="11.5" r="1" />
      <circle cx="10" cy="7.5" r="1" />
      <circle cx="15" cy="7.5" r="1" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2.5" />
      <path d="m16 10 5-3v10l-5-3" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M3 10h18M7 15h4" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
};

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}
