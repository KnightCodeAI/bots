// The message bar's own glyphs (the plus, the mic, Send's arrow and the call's soundwave), drawn as dusk bot draws them
// in its bar (https://github.com/DuskBotAI/duskbot, src/icons/gravity.ts and src/icons/drawn.tsx, used with its
// maintainer's permission; see
// THIRD-PARTY-NOTICES.md). The shapes are Gravity UI icons, Copyright (c) 2022 YANDEX LLC, under the MIT License.
// Each is a filled 16-unit shape with no air around it, so at 16px it reads as heavy as the bar's round buttons.

const PATHS = {
	plus: "M8 1.75a.75.75 0 0 1 .75.75v4.75h4.75a.75.75 0 0 1 0 1.5H8.75v4.75a.75.75 0 0 1-1.5 0V8.75H2.5a.75.75 0 0 1 0-1.5h4.75V2.5A.75.75 0 0 1 8 1.75",
	mic: "M9.5 7V3.5a1.5 1.5 0 1 0-3 0V7a1.5 1.5 0 1 0 3 0M8 .5a3 3 0 0 0-3 3V7a3 3 0 0 0 6 0V3.5a3 3 0 0 0-3-3m.75 12.454A6 6 0 0 0 14 7v-.25a.75.75 0 0 0-1.5 0V7a4.5 4.5 0 1 1-9 0v-.25a.75.75 0 0 0-1.5 0V7c0 3.06 2.29 5.585 5.25 5.954v1.796a.75.75 0 0 0 1.5 0z",
	"arrow-up":
		"M8 14.75a.75.75 0 0 1-.75-.75V3.81L4.53 6.53a.75.75 0 0 1-1.06-1.06l4-4a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1-1.06 1.06L8.75 3.81V14a.75.75 0 0 1-.75.75",
} as const;

export function BarGlyph({ name, className }: { name: keyof typeof PATHS; className?: string }) {
	return (
		<svg
			width={16}
			height={16}
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden
			className={`kb-bar-glyph kb-bar-glyph--${name}${className ? ` ${className}` : ""}`}
		>
			<path fill="currentColor" fillRule="evenodd" clipRule="evenodd" d={PATHS[name]} />
		</svg>
	);
}

/** The call button's soundwave: five rounded bars, tallest in the middle. */
export function WaveGlyph({ className }: { className?: string }) {
	return (
		<svg
			width={16}
			height={16}
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden
			className={`kb-bar-glyph kb-bar-glyph--wave${className ? ` ${className}` : ""}`}
		>
			<path
				d="M2 6.75v2.5M5 4.25v7.5M8 1.75v12.5M11 4.75v6.5M14 6.75v2.5"
				stroke="currentColor"
				strokeWidth={1.75}
				strokeLinecap="round"
			/>
		</svg>
	);
}
