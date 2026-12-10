import { Menu } from "../primitives/icons/index.ts";
import { IconButton } from "../primitives/IconButton.tsx";
import { useMediaQuery } from "../framework/hooks.ts";
import { PHONE_QUERY } from "../framework/platform.ts";

export const useIsPhone = (): boolean => useMediaQuery(PHONE_QUERY);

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
