import { AppLogo } from "@/components/brand/chat-app-logos";
import { CONNECTOR_LOGOS, CONNECTOR_MARKS } from "@/components/brand/connector-logos";

const isLight = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
};

export function ConnectorLogo({ id, className = "size-4" }: { id: string; className?: string }) {
  if (id === "slack") return <AppLogo name="slack" className={className} />;
  const logo = CONNECTOR_LOGOS[id];
  if (logo)
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill={logo.color}>
        <path d={logo.path} />
      </svg>
    );
  const mark = CONNECTOR_MARKS[id];
  const background = mark?.color ?? "#85857c";
  return (
    <span
      aria-hidden="true"
      className={`grid place-items-center rounded-[4px] text-[10px] font-bold ${className}`}
      style={{ background, color: isLight(background) ? "#1b1b18" : "#ffffff" }}
    >
      {mark?.letter ?? id[0]?.toUpperCase()}
    </span>
  );
}
