// Keeps a drawn avatar on a host element: mounted before the first paint, updated after each render, destroyed with it.
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { type AvatarController, type AvatarOptions, mountAvatar } from "./driver.ts";

/** Draws an avatar into `host` with `options`; the driver owns the host's children while it is mounted. */
export function useAvatarDriver(host: RefObject<HTMLElement | null>, options: AvatarOptions): void {
	const avatar = useRef<AvatarController | null>(null);
	const latest = useRef(options);
	useLayoutEffect(() => {
		latest.current = options;
	});
	// Mount before paint so the first frame never flashes empty.
	useLayoutEffect(() => {
		const mounted = mountAvatar(host.current!, latest.current);
		avatar.current = mounted;
		return () => {
			mounted.destroy();
			avatar.current = null;
		};
	}, [host]);
	useEffect(() => {
		avatar.current?.update(latest.current);
	});
}
