import { type ConnectorPermissions, destroysByName, type PermissionLevel } from "@heygofer/protocol";

export const DEFAULT_PERMISSIONS: ConnectorPermissions = { reads: "auto", writes: "approval", tools: {} };

export interface ConnectorTool {
	name: string;
	annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
}

export const isRead = (tool: ConnectorTool) => tool.annotations?.readOnlyHint === true;

export const isDestructive = (tool: ConnectorTool, appId?: string) =>
	!isRead(tool) && (tool.annotations?.destructiveHint === true || destroysByName(tool.name, appId));

export const DESTRUCTIVE_REASON = "It deletes or removes something";

export function permissionFor(permissions: ConnectorPermissions, tool: ConnectorTool, appId?: string): PermissionLevel {
	const own = permissions.tools[tool.name];
	if (own) return own;
	if (isRead(tool)) return permissions.reads;
	return permissions.writes === "auto" && isDestructive(tool, appId) ? "approval" : permissions.writes;
}

export function connectorGate(level: PermissionLevel): "refuse" | "ask" | "mode" {
	return level === "blocked" ? "refuse" : level === "approval" ? "ask" : "mode";
}
