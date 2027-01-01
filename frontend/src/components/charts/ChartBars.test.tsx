import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChartBars } from "./ChartBars";
import { makePlot } from "./plot";

/** Columns 100 wide, with zero half way down (50). */
const plot = makePlot({
	size: { width: 200, height: 130 },
	room: { top: 0, right: 0, left: 0 },
	count: 2,
	ticks: [-10, 10],
	columns: true,
});

function bars(...sets: (number | null)[][]) {
	if (!plot) throw new Error("no room");
	const series = sets.map((values, index) => ({ name: String(index), color: "red", values }));
	const { container } = render(
		<svg aria-hidden="true">
			<ChartBars plot={plot} series={series} />
		</svg>,
	);
	// A series draws all its bars in one path, and each bar ends by closing its own shape.
	return [...container.querySelectorAll("path")].flatMap(
		(path) => path.getAttribute("d")?.match(/[^Z]+Z/g) ?? [],
	);
}

describe("ChartBars", () => {
	it("draws each bar from zero to its value, rounded at that end", () => {
		expect(bars([10, -10])).toEqual([
			"M10,50V3A3,3,0,0,1,13,0H87A3,3,0,0,1,90,3V50Z",
			"M110,50V97A3,3,0,0,0,113,100H187A3,3,0,0,0,190,97V50Z",
		]);
	});

	it("puts the series side by side in each column", () => {
		// 80 of the column's 100, less 4 between them.
		const starts = bars([10, 10], [10, 10]).map((bar) => bar.split(",")[0]);
		expect(starts).toEqual(["M10", "M110", "M52", "M152"]);
	});

	it("draws nothing for a zero or a missing value", () => {
		expect(bars([0, null])).toEqual([]);
	});
});
