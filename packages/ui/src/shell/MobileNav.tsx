// Phones get one column: a menu button opens the sidebar as a drawer over the chat, and the details pane opens as a
// full-screen sheet. Picking anything in the drawer closes it.
import { Menu } from "../primitives/icons/index.ts";
import { IconButton } from "../primitives/IconButton.tsx";
import { useMediaQuery } from "../framework/hooks.ts";
import { PHONE_QUERY } from "../framework/platform.ts";

/** True on a phone-width screen. */
export const useIsPhone = (): boolean => useMediaQuery(PHONE_QUERY);

/** The menu button and, while the drawer is open, the scrim that closes it. */
export function MobileNav({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
	return (
		<>
			<IconButton
				className="kb-mobile-menu"
				label="Menu"
				icon={<Menu size={18} strokeWidth={1.75} />}
				aria-expanded={open}
				onClick={() => onOpenChange(!open)}
			/>
			{open && (
				<button type="button" className="kb-mobile-scrim" aria-label="Close menu" onClick={() => onOpenChange(false)} />
			)}
		</>
	);
}
