import { describe, expect, it } from "vitest";
import { makePlot, positionAt } from "./plot";

/** The values go from 50 to 250 across and from 10 to 110 down. */
const base = {
	size: { width: 270, height: 140 },
	room: { top: 10, right: 20, left: 50 },
	count: 5,
	ticks: [-100, 0, 100, 200, 300],
};
const plotWith = (options: Partial<Parameters<typeof makePlot>[0]> = {}) => {
	const plot = makePlot({ ...base, ...options });
	if (!plot) throw new Error("no room");
	return plot;
};

describe("makePlot", () => {
	it("puts the first and last positions at the edges, or a little in", () => {
		expect([0, 2, 4].map(plotWith().x)).toEqual([50, 150, 250]);
		expect([0, 2, 4].map(plotWith({ inset: 20 }).x)).toEqual([70, 150, 230]);
	});

	it("puts bars in the middle of their columns", () => {
		expect([0, 1, 4].map(plotWith({ columns: true }).x)).toEqual([70, 110, 230]);
	});

	it("puts a position with no others in the middle", () => {
		expect(plotWith({ count: 1 }).x(0)).toBe(150);
	});

	it("places values between the lowest and the highest number of the axis", () => {
		expect([300, 0, -100].map(plotWith().y)).toEqual([10, 85, 110]);
	});

	it("is not there when the element is too small", () => {
		expect(makePlot({ ...base, size: { width: 70, height: 140 } })).toBeNull();
		expect(makePlot({ ...base, size: { width: 270, height: 40 } })).toBeNull();
	});
});

describe("positionAt", () => {
	it("finds the nearest position", () => {
		expect([50, 74, 76, 250].map((x) => positionAt(plotWith(), 5, { x, y: 50 }))).toEqual([
			0, 0, 1, 4,
		]);
	});

	it("finds the column", () => {
		const bars = plotWith({ columns: true });
		expect([51, 89, 91, 250].map((x) => positionAt(bars, 5, { x, y: 50 }))).toEqual([0, 0, 1, 4]);
	});

	it("finds the only position from anywhere in the plot", () => {
		expect(positionAt(plotWith({ count: 1 }), 1, { x: 60, y: 50 })).toBe(0);
	});

	it("finds none outside the plot", () => {
		const outside = [
			{ x: 49, y: 50 },
			{ x: 251, y: 50 },
			{ x: 150, y: 9 },
			{ x: 150, y: 111 },
		];
		for (const place of outside) expect(positionAt(plotWith(), 5, place)).toBeNull();
	});
});
