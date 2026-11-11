interface ScoreBadgeProps {
	/** "2 – 4", home side first. */
	readonly score: string;
	readonly result: "win" | "draw" | "loss";
	readonly size?: "md" | "lg";
}

const RESULT_CLASSES = {
	win: "bg-status-success-bg text-status-success-text",
	draw: "bg-status-warning-bg text-status-warning-text",
	loss: "bg-status-danger-bg text-status-danger-text",
} as const;

const SIZE_CLASSES = {
	md: "px-4 py-2 text-4xl sm:text-5xl",
	lg: "px-5 py-2.5 text-5xl sm:text-6xl",
} as const;

/** A game's score, large and coloured by the outcome, so it is the first thing seen on a card. */
export function ScoreBadge({ score, result, size = "md" }: Readonly<ScoreBadgeProps>) {
	return (
		<span
			className={`inline-block whitespace-nowrap rounded-lg font-display font-extrabold leading-none tabular-nums ${RESULT_CLASSES[result]} ${SIZE_CLASSES[size]}`}
		>
			{score}
		</span>
	);
}
