import { useChartTheme } from "@/hooks/useChartTheme";
import { fitLabels, textWidth } from "./axisLabels";
import type { Plot } from "./plot";

/** How the axes of a chart look. */
export interface AxesLook {
	fontSize?: number;
	/** Lines behind the values: dashed both ways, across only, or none. */
	grid?: "dashed" | "across" | "none";
	/** The least space between two labels at the bottom. */
	labelGap?: number;
	/** Writes a number of the vertical axis. */
	formatTick?: (value: number) => string;
}

interface XYAxesProps extends AxesLook {
	plot: Plot;
	/** The numbers of the vertical axis. */
	ticks: readonly number[];
	/** The name of each position. The ones that don't fit are left out. */
	labels: readonly string[];
	/** Where the chart ends, across. */
	end: number;
}

/** A line of text's height, against its font size. */
const LINE = 1.6;

/** The numbers beside a chart, the names under it and the lines behind it. */
export function XYAxes({
	plot,
	ticks,
	labels,
	end,
	fontSize = 11,
	grid = "none",
	labelGap = 5,
	formatTick = String,
}: Readonly<XYAxesProps>) {
	const ct = useChartTheme();
	const { left, top, right, bottom } = plot;
	const named = fitLabels(
		labels.map((text, index) => ({ x: plot.x(index), width: textWidth(text, fontSize) })),
		end,
		labelGap,
	);
	const across = ticks.map((tick) => `M${left},${plot.y(tick)}H${right}`);
	const columns = [left, ...named.map(({ index }) => plot.x(index)), right];
	const down = columns.map((x) => `M${x},${top}V${bottom}`);
	const lines = { none: [], across, dashed: [...across, ...down] }[grid];
	return (
		<>
			<path
				d={lines.join("")}
				stroke={ct.gridStroke}
				strokeDasharray={grid === "dashed" ? "3 3" : undefined}
			/>
			<path d={`M${left},${bottom}H${right}`} stroke={ct.axisLineStroke} />
			<g fontSize={fontSize} fill={ct.tickFill}>
				{ticks.map((tick) => (
					<text
						key={tick}
						x={left - 8}
						// The highest one moves down when it would stick out of the chart.
						y={Math.max(plot.y(tick), (fontSize * LINE) / 2)}
						dy="0.355em"
						textAnchor="end"
					>
						{formatTick(tick)}
					</text>
				))}
				{named.map(({ index, x }) => (
					<text key={index} x={x} y={bottom + 8} dy="0.71em" textAnchor="middle">
						{labels[index]}
					</text>
				))}
			</g>
		</>
	);
}
