import type { ReactNode } from "react";
import { useElementSize } from "@/hooks/useElementSize";
import { axisTicks } from "./axisTicks";
import { ChartFrame } from "./ChartFrame";
import { ChartLegend } from "./ChartLegend";
import { type ChartSeries, makePlot, type Plot, positionAt, type Room } from "./plot";
import { type AxesLook, XYAxes } from "./XYAxes";

/** How a chart is laid out. */
export interface XYLayout extends AxesLook {
	room: Room;
	/** Moves the first and last positions in from the edges. */
	inset?: number;
	/** The height, and the space around the chart. */
	className: string;
}

interface XYChartProps extends XYLayout {
	/** What the chart shows, for a screen reader. */
	label: string;
	/** The name of each position, left to right. */
	labels: readonly string[];
	series: readonly ChartSeries[];
	/** Writes a value, in the box beside the point being read. */
	format: (value: number) => string;
	/** What the box calls a position, where its label is too short. */
	titleOf?: (index: number) => string;
	/** For things that are counted: no decimals on the axis. */
	whole?: boolean;
	/** The axis starts near the lowest value instead of at zero. */
	zoomed?: boolean;
	/** Bars need a column at each position. */
	columns?: boolean;
	legend?: { marks: "bars" | "lines"; fontSize: number };
	/** Draws the values, given the point being read. */
	children: (plot: Plot, active: number | null) => ReactNode;
}

/** Values over positions, such as months: the axes, the legend and the values on hover. */
export function XYChart({
	label,
	labels,
	series,
	format,
	titleOf = (index) => labels[index] ?? "",
	whole,
	zoomed,
	columns,
	legend,
	room,
	inset,
	className,
	children,
	...look
}: Readonly<XYChartProps>) {
	const [ref, size] = useElementSize<HTMLDivElement>();
	const count = labels.length;

	const drawing = () => {
		const values = series
			.flatMap((s) => s.values)
			.filter((value): value is number => Number.isFinite(value));
		if (!size || count === 0 || values.length === 0) return null;
		if (!zoomed) values.push(0);
		const ticks = axisTicks(Math.min(...values), Math.max(...values), whole);
		const plot = makePlot({ size, room, count, ticks, columns, inset });
		if (!plot) return null;

		// Made once here, so it isn't worked out again on every move of the pointer.
		const axes = <XYAxes {...look} plot={plot} ticks={ticks} labels={labels} end={size.width} />;
		return (
			<ChartFrame
				label={label}
				count={count}
				pointAt={(place) => positionAt(plot, count, place)}
				placeOf={(index, pointerY) => ({
					x: plot.x(index),
					y: pointerY ?? (plot.top + plot.bottom) / 2,
				})}
				valuesOf={(index) => ({
					title: titleOf(index),
					rows: series.flatMap(({ name, color, values }) => {
						const value = values[index] ?? null;
						if (value === null) return [];
						return [{ name: series.length > 1 ? name : undefined, value: format(value), color }];
					}),
				})}
				within={plot}
			>
				{(active) => (
					<>
						{axes}
						{active !== null && (
							<path
								d={`M${plot.x(active)},${plot.top}V${plot.bottom}`}
								stroke="#ccc"
								strokeWidth={columns ? plot.step : 1}
							/>
						)}
						{children(plot, active)}
					</>
				)}
			</ChartFrame>
		);
	};

	return (
		<div className={`flex flex-col ${className}`}>
			<div ref={ref} className="relative min-h-0 flex-1">
				{drawing()}
			</div>
			{legend && <ChartLegend series={series} {...legend} />}
		</div>
	);
}
