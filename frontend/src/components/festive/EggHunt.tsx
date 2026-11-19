import { useState } from "react";
import { t } from "@/i18n";
import { type EggPattern, EggSlot } from "./art";
import { HiddenEgg } from "./HiddenEgg";

interface HiddenSpot {
	pattern: EggPattern;
	/** Where the egg hides: at the card's edges on a phone, further out on wider screens. */
	className: string;
}

const SPOTS: HiddenSpot[] = [
	{
		pattern: "zigzag",
		className: "-left-3 bottom-28 h-12 w-10 rotate-[14deg] sm:-left-12 sm:h-14 sm:w-11",
	},
	{
		pattern: "stripes",
		className:
			"-right-3 top-36 h-11 w-9 -rotate-6 sm:-right-20 xl:-right-72 xl:top-1/3 xl:h-13 xl:w-10",
	},
	{
		pattern: "dots",
		className:
			"-right-2 bottom-6 h-10 w-8 -rotate-[22deg] sm:-left-20 sm:right-auto xl:-left-80 xl:bottom-auto xl:top-4",
	},
];

/** Almonds thrown out when the last egg is found, as (dx, dy) in px and a colour. */
const ALMONDS = Array.from({ length: 14 }, (_, i) => {
	const angle = (i / 14) * Math.PI * 2;
	return {
		dx: Math.round(Math.cos(angle) * 170),
		dy: Math.round(Math.sin(angle) * 80),
		color: ["#b30909", "#ff9245", "#ffffff", "#f2d9b8", "#22293c"][i % 5],
		delay: (i % 3) * 60,
	};
});

/**
 * Login at Páscoa: three eggs hidden around the card. A counter shows once one is found; all three
 * bring a message and a burst of amêndoas. Nothing is kept: every visit starts a new hunt.
 * Render it inside the card's positioned wrapper, after the form.
 */
export function EggHunt() {
	const [found, setFound] = useState<EggPattern[]>([]);
	const total = SPOTS.length;
	const done = found.length === total;

	return (
		<>
			{SPOTS.filter((spot) => !found.includes(spot.pattern)).map((spot) => (
				<HiddenEgg
					key={spot.pattern}
					pattern={spot.pattern}
					onFind={() => setFound((f) => [...f, spot.pattern])}
					className={`absolute ${spot.className}`}
				/>
			))}
			<div role="status" className="mt-4 flex min-h-7 flex-col items-center gap-3">
				{found.length > 0 && (
					<p className="flex items-center gap-2 text-xs text-on-surface-variant">
						{SPOTS.map((_, i) => (
							<EggSlot
								// biome-ignore lint/suspicious/noArrayIndexKey: three fixed slots that fill in order.
								key={i}
								found={i < found.length}
								className="h-[18px] w-[14px] text-navy-ink"
							/>
						))}
						{t("festive.pascoa.huntCount", { count: found.length, total })}
					</p>
				)}
				{done && (
					<p className="relative w-full bg-navy-panel px-4 py-3 text-sm font-medium text-white">
						{ALMONDS.map((a) => (
							<span
								key={`${a.dx}-${a.dy}`}
								aria-hidden="true"
								className="absolute left-1/2 top-1/2 hidden h-2 w-3 rounded-full motion-safe:block motion-safe:animate-festive-burst"
								style={
									{
										background: a.color,
										"--festive-dx": `${a.dx}px`,
										"--festive-dy": `${a.dy}px`,
										animationDelay: `${a.delay}ms`,
									} as React.CSSProperties
								}
							/>
						))}
						{t("festive.pascoa.huntDone", { total })}
					</p>
				)}
			</div>
		</>
	);
}
