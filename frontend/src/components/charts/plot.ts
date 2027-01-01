import type { ElementSize } from "@/hooks/useElementSize";
import type { Point } from "./linePath";

/** One set of values of a chart, in the order of its positions. Null where it has none. */
export interface ChartSeries {
	name: string;
	color: string;
	values: readonly (number | null)[];
}

export interface Box {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** The part of a chart where the values are drawn. */
export interface Plot extends Box {
	/** From one position to the next. */
	step: number;
	/** Where a position stands, across. */
	x: (index: number) => number;
	/** Where a value stands, down. */
	y: (value: number) => number;
}

/** What is left around the values. The numbers of the vertical axis go on the left. */
export interface Room {
	top: number;
	right: number;
	left: number;
}

/** Under the values, for the labels of the positions. */
const LABEL_ROOM = 30;

interface PlotOptions {
	size: ElementSize;
	room: Room;
	/** How many positions there are. */
	count: number;
	/** The numbers of the vertical axis, lowest first. */
	ticks: readonly number[];
	/** Each position is the middle of a column, for bars. Otherwise the first and last are at the edges. */
	columns?: boolean;
	/** Moves the first and last positions in from the edges. */
	inset?: number;
}

/** Null when the element is too small to draw anything in. */
export function makePlot(options: PlotOptions): Plot | null {
	const { size, room, count, ticks, columns, inset = 0 } = options;
	const { left, top } = room;
	const right = size.width - room.right;
	const bottom = size.height - LABEL_ROOM;
	if (right <= left || bottom <= top) return null;

	let step = 0;
	let first = (left + right) / 2;
	if (columns) {
		step = (right - left) / count;
		first = left + step / 2;
	} else if (count > 1) {
		step = (right - left - 2 * inset) / (count - 1);
		first = left + inset;
	}
	const lowest = ticks[0] ?? 0;
	const highest = ticks.at(-1) ?? 1;
	return {
		left,
		top,
		right,
		bottom,
		step,
		x: (index) => first + index * step,
		y: (value) => bottom - ((bottom - top) * (value - lowest)) / (highest - lowest),
	};
}

/** The position nearest to a place in the plot. Null outside it. */
export function positionAt(plot: Plot, count: number, { x, y }: Point): number | null {
	if (x < plot.left || x > plot.right || y < plot.top || y > plot.bottom) return null;
	const nearest = Math.round((x - plot.x(0)) / (plot.step || 1));
	return Math.min(Math.max(nearest, 0), count - 1);
}
