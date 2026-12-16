import { AppLogo } from "@/components/brand/chat-app-logos";
import { CONNECTOR_LOGOS, logoUrl } from "@/components/brand/connector-logos";

export function ConnectorLogo({ id, className = "size-4" }: { id: string; className?: string }) {
  if (id === "slack") return <AppLogo name="slack" className={className} />;
  const logo = CONNECTOR_LOGOS[id];
  if (logo)
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill={logo.color}>
        <path d={logo.path} />
      </svg>
    );
  return <img src={logoUrl(id)} alt="" loading="lazy" decoding="async" className={`object-contain ${className}`} />;
}
