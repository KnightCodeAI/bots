import { AppLogo } from "@/components/brand/chat-app-logos";
import { CONNECTOR_LOGOS, CONNECTOR_MARKS } from "@/components/brand/connector-logos";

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
  return (
    <span
      aria-hidden="true"
      className={`grid place-items-center rounded-[4px] text-[10px] font-bold text-white ${className}`}
      style={{ background: mark?.color ?? "#85857c" }}
    >
      {mark?.letter ?? id[0]?.toUpperCase()}
    </span>
  );
}
