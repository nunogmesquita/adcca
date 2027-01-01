import { useId } from "react";
import { smoothPath, straightPath } from "./linePath";
import type { ChartSeries, Plot } from "./plot";

interface ChartLineProps {
	plot: Plot;
	series: ChartSeries;
	/** The point being read gets a larger dot. */
	active: number | null;
	width?: number;
	dashed?: boolean;
	smooth?: boolean;
	/** A dot on each value. A value with no other to join always gets one. */
	dots?: "hollow" | "filled" | "none";
	/** Shades the space under the line, fading towards the axis. */
	shaded?: boolean;
}

/** The values of one series joined by a line, over any position where it has none. */
export function ChartLine({
	plot,
	series,
	active,
	width = 2,
	dashed,
	smooth,
	dots = "none",
	shaded,
}: Readonly<ChartLineProps>) {
	const shade = useId();
	const points = series.values.flatMap((value, index) =>
		value === null ? [] : [{ index, x: plot.x(index), y: plot.y(value) }],
	);
	const first = points[0];
	if (!first) return null;

	const line = smooth ? smoothPath(points) : straightPath(points);
	const filled = dots === "filled";
	const radius = filled ? 4 : 3;
	const reading = points.find(({ index }) => index === active);
	return (
		<>
			{shaded && (
				<>
					<linearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor={series.color} stopOpacity={0.15} />
						<stop offset="100%" stopColor={series.color} stopOpacity={0} />
					</linearGradient>
					<path d={`${line}V${plot.bottom}H${first.x}Z`} fill={`url(#${shade})`} />
				</>
			)}
			<path
				d={line}
				fill="none"
				stroke={series.color}
				strokeWidth={width}
				strokeDasharray={dashed ? "6 5" : undefined}
			/>
			{(dots !== "none" || points.length === 1) &&
				points.map(({ index, x, y }) => (
					<circle
						key={index}
						cx={x}
						cy={y}
						r={radius}
						fill={filled ? series.color : "#fff"}
						stroke={series.color}
						strokeWidth={width}
					/>
				))}
			{reading && (
				<circle
					cx={reading.x}
					cy={reading.y}
					r={dots === "none" ? 4 : radius + 2}
					fill={series.color}
					stroke="#fff"
					strokeWidth={2}
				/>
			)}
		</>
	);
}
