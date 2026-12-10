import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { type AvatarController, type AvatarOptions, mountAvatar } from "./driver.ts";

export function useAvatarDriver(host: RefObject<HTMLElement | null>, options: AvatarOptions): void {
	const avatar = useRef<AvatarController | null>(null);
	const latest = useRef(options);
	useLayoutEffect(() => {
		latest.current = options;
	});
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
