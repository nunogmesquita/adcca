import { type StatusTone, TONE_CLASSES } from "@/components/ui/status";

interface ScoreBadgeProps {
	/** "2 – 4", home side first. */
	readonly score: string;
	readonly result: "win" | "draw" | "loss";
	readonly size?: "md" | "lg";
}

/** A win reads as good news, a draw as so-so, a loss as bad: the status tones of every portal. */
export const RESULT_TONE = {
	win: "success",
	draw: "warning",
	loss: "danger",
} as const satisfies Record<ScoreBadgeProps["result"], StatusTone>;

const SIZE_CLASSES = {
	md: "px-4 py-2 text-4xl sm:text-5xl",
	lg: "px-5 py-2.5 text-5xl sm:text-6xl",
} as const;

/** A game's score, large and coloured by the outcome, so it is the first thing seen on a card. */
export function ScoreBadge({ score, result, size = "md" }: Readonly<ScoreBadgeProps>) {
	return (
		<span
			className={`inline-block whitespace-nowrap rounded-lg font-display font-extrabold leading-none tabular-nums ${TONE_CLASSES[RESULT_TONE[result]]} ${SIZE_CLASSES[size]}`}
		>
			{score}
		</span>
	);
}
