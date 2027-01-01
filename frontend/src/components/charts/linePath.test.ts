import { describe, expect, it } from "vitest";
import { smoothPath, straightPath } from "./linePath";

const points = [
	{ x: 0, y: 90 },
	{ x: 10, y: 40 },
	{ x: 20, y: 35 },
	{ x: 30, y: 60 },
	{ x: 40, y: 60 },
];

it("joins the points with straight lines", () => {
	expect(straightPath(points.slice(0, 3))).toBe("M0,90L10,40L20,35");
});

describe("smoothPath", () => {
	/** The numbers of each curve: two that bend it, then where it ends. */
	const curves = smoothPath(points)
		.split("C")
		.slice(1)
		.map((curve) => curve.split(",").map(Number));

	it("goes through every point", () => {
		expect(curves.map((curve) => ({ x: curve[4], y: curve[5] }))).toEqual(points.slice(1));
	});

	it("never goes above or below the points on each side, which would invent values", () => {
		for (const [index, [, bendA = 0, , bendB = 0]] of curves.entries()) {
			const sides = [points[index]?.y ?? 0, points[index + 1]?.y ?? 0];
			for (const bend of [bendA, bendB]) {
				expect(bend).toBeGreaterThanOrEqual(Math.min(...sides));
				expect(bend).toBeLessThanOrEqual(Math.max(...sides));
			}
		}
	});

	it("has nothing to draw for a single point", () => {
		expect(smoothPath(points.slice(0, 1))).toBe("M0,90");
	});
});
