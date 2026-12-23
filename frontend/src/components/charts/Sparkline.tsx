interface SparklineProps {
	/** Oldest first; a single one is a dot. */
	readonly values: readonly number[];
	readonly width?: number;
	readonly height?: number;
}

const PAD = 5;

/**
 * The shape of a few results in a table's row, its last one marked. Decoration only: the numbers are
 * beside it, so screen readers skip it.
 */
export function Sparkline({ values, width = 110, height = 32 }: SparklineProps) {
	if (values.length === 0) return null;
	const low = Math.min(...values);
	const span = Math.max(...values) - low;
	const points = values.map((value, index) => [
		values.length === 1 ? width / 2 : PAD + (index * (width - 2 * PAD)) / (values.length - 1),
		span === 0 ? height / 2 : height - PAD - ((value - low) / span) * (height - 2 * PAD),
	]);
	const [x, y] = points.at(-1) as [number, number];
	return (
		<svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
			<polyline
				points={points.map((point) => point.join(",")).join(" ")}
				fill="none"
				strokeWidth={2}
				strokeLinejoin="round"
				className="stroke-navy dark:stroke-on-surface-variant"
			/>
			<circle cx={x} cy={y} r={3.5} className="fill-primary" />
		</svg>
	);
}
