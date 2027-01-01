import type { ChartSeries, Plot } from "./plot";

interface ChartBarsProps {
	plot: Plot;
	series: readonly ChartSeries[];
}

/** Of a column, left empty on each side. */
const MARGIN = 0.1;
/** Between two bars of the same column. */
const GAP = 4;
const CORNER = 3;

/** From zero to the value, rounded at that end, whether it is above or below. */
function barPath(x: number, width: number, zero: number, end: number): string {
	const corner = Math.min(CORNER, width / 2, Math.abs(end - zero) / 2);
	const turn = end < zero ? 1 : 0;
	const shoulder = end < zero ? end + corner : end - corner;
	const round = (toX: number, toY: number) => `A${corner},${corner},0,0,${turn},${toX},${toY}`;
	return [
		`M${x},${zero}V${shoulder}`,
		round(x + corner, end),
		`H${x + width - corner}`,
		round(x + width, shoulder),
		`V${zero}Z`,
	].join("");
}

/** A bar for each series side by side in every column. Nothing is drawn for a zero. */
export function ChartBars({ plot, series }: Readonly<ChartBarsProps>) {
	const free = plot.step * (1 - 2 * MARGIN);
	const others = series.length - 1;
	// A column too narrow for the space between its bars does without it.
	const gap = free > GAP * others ? GAP : 0;
	const share = (free - gap * others) / series.length;
	const width = share > 1 ? Math.round(share) : share;
	return series.map(({ name, color, values }, order) => {
		const bars = values.map((value, index) => {
			if (!value) return "";
			const x = plot.x(index) - free / 2 + order * (width + gap);
			return barPath(x, width, plot.y(0), plot.y(value));
		});
		return <path key={name} fill={color} d={bars.join("")} />;
	});
}
