import type { ChartTheme } from "@/hooks/useChartTheme";

/** The margin, grid and axes of the charts in euros over time, in the current theme. */
export function euroAxes(ct: ChartTheme) {
	const tick = { fontSize: 11, fill: ct.tickFill };
	return {
		margin: { top: 5, right: 20, left: 10, bottom: 5 },
		grid: { strokeDasharray: "3 3", stroke: ct.gridStroke },
		x: { dataKey: "label", tick, tickLine: false, axisLine: { stroke: ct.axisLineStroke } },
		y: { tick, tickLine: false, axisLine: false, tickFormatter: (v: number) => `${v}€` },
	};
}
