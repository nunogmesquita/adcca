import { type ReactNode, useState } from "react";
import { t } from "@/i18n";
import type { Festivity } from "@/utils/festivity";
import { BunnyEars, SantaHat } from "./art";

interface FestiveCrestProps {
	readonly festivity: Festivity | null;
	/** The crest's rendered height in px; the hat and ears scale with it. */
	readonly size: number;
	/** The crest itself (a `Crest` or the panel's logo image). */
	readonly children: ReactNode;
	/** Login only: three taps on the crest make the Santa hat hop off, three more put it back. */
	readonly playful?: boolean;
	readonly className?: string;
}

const TAPS_TO_HOP = 3;

/** The crest dressed for the season: a Santa hat at Natal, bunny ears at Páscoa. */
export function FestiveCrest({
	festivity,
	size,
	children,
	playful = false,
	className = "",
}: FestiveCrestProps) {
	const [taps, setTaps] = useState(0);
	if (!festivity) return <>{children}</>;

	const hatOff = taps >= TAPS_TO_HOP;
	const decorated = (
		<span className={`relative inline-flex justify-center ${className}`}>
			{festivity === "pascoa" && (
				<BunnyEars
					className="pointer-events-none absolute left-1/2 -translate-x-1/2"
					style={{ width: size * 1.1, height: size * 0.61, top: -size * 0.45 }}
				/>
			)}
			<span className="relative inline-flex">{children}</span>
			{festivity === "natal" && (
				<SantaHat
					className="pointer-events-none absolute motion-safe:transition-transform motion-safe:duration-300"
					style={{
						width: size * 0.69,
						height: size * 0.58,
						top: -size * 0.25,
						left: `calc(50% + ${size * 0.05}px)`,
						transform: hatOff
							? `translate(${size * 0.15}px, ${-size * 0.4}px) rotate(-28deg)`
							: "rotate(16deg)",
					}}
				/>
			)}
		</span>
	);

	if (!playful || festivity !== "natal") return decorated;
	return (
		// A toy for mouse and touch only: out of the tab order, so Tab goes straight to the form.
		<button
			type="button"
			tabIndex={-1}
			aria-label={t("festive.crestLabel")}
			onClick={() => setTaps((n) => (n >= TAPS_TO_HOP * 2 - 1 ? 0 : n + 1))}
			className="cursor-pointer border-0 bg-transparent p-0"
		>
			{decorated}
		</button>
	);
}
