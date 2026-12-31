import { render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { ChartLine } from "./ChartLine";
import { makePlot } from "./plot";

/** Positions 100 apart from 0, and values from 0 at the bottom (100) to 10 at the top (0). */
const plot = makePlot({
	size: { width: 200, height: 130 },
	room: { top: 0, right: 0, left: 0 },
	count: 3,
	ticks: [0, 10],
});

function renderLine(
	values: (number | null)[],
	look: Partial<ComponentProps<typeof ChartLine>> = {},
) {
	if (!plot) throw new Error("no room");
	const { container } = render(
		<svg aria-hidden="true">
			<ChartLine plot={plot} series={{ name: "a", color: "red", values }} active={null} {...look} />
		</svg>,
	);
	return {
		lines: [...container.querySelectorAll("path")].map((path) => path.getAttribute("d")),
		dots: [...container.querySelectorAll("circle")].map(
			(dot) => `${dot.getAttribute("cx")},${dot.getAttribute("cy")} r${dot.getAttribute("r")}`,
		),
	};
}

describe("ChartLine", () => {
	it("joins the values it has, over the ones it doesn't", () => {
		expect(renderLine([0, null, 10])).toEqual({ lines: ["M0,100L200,0"], dots: [] });
	});

	it("marks each value when asked, and the one being read with a larger dot", () => {
		expect(renderLine([0, null, 10], { dots: "hollow", active: 2 }).dots).toEqual([
			"0,100 r3",
			"200,0 r3",
			"200,0 r5",
		]);
		expect(renderLine([0, 5, 10], { active: 1 }).dots).toEqual(["100,50 r4"]);
	});

	it("marks no point where the position being read has no value", () => {
		expect(renderLine([0, null, 10], { active: 1 }).dots).toEqual([]);
	});

	it("shows a value with no other to join as a dot", () => {
		expect(renderLine([null, 5, null]).dots).toEqual(["100,50 r3"]);
	});

	it("shades down to the axis", () => {
		expect(renderLine([0, 5, 10], { shaded: true }).lines[0]).toBe("M0,100L100,50L200,0V100H0Z");
	});

	it("draws nothing without values", () => {
		expect(renderLine([null, null, null], { dots: "filled", shaded: true })).toEqual({
			lines: [],
			dots: [],
		});
	});
});
