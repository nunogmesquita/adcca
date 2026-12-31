import { describe, expect, it } from "vitest";
import { axisTicks } from "./axisTicks";

describe("axisTicks", () => {
	it.each([
		{ name: "from zero up", min: 0, max: 3420, ticks: [0, 900, 1800, 2700, 3600] },
		{ name: "through zero", min: -1200, max: 5200, ticks: [-2000, 0, 2000, 4000, 6000] },
		{ name: "up to zero", min: -1250.5, max: 0, ticks: [-1400, -1050, -700, -350, 0] },
		{ name: "far from zero", min: 1.89, max: 1.98, ticks: [1.89, 1.92, 1.95, 1.98, 2.01] },
		{ name: "in cents, with no stray decimals", min: 0, max: 0.4, ticks: [0, 0.1, 0.2, 0.3, 0.4] },
		{ name: "when all is zero", min: 0, max: 0, ticks: [0, 1, 2, 3, 4] },
		{ name: "around the only value there is", min: 7, max: 7, ticks: [5, 6, 7, 8, 9] },
	])("gives five easy numbers $name", ({ min, max, ticks }) => {
		expect(axisTicks(min, max)).toEqual(ticks);
	});

	it("has no decimals for things that are counted", () => {
		expect(axisTicks(0, 3)).toEqual([0, 0.75, 1.5, 2.25, 3]);
		expect(axisTicks(0, 3, true)).toEqual([0, 1, 2, 3, 4]);
	});

	it("reaches from the lowest value to the highest, whatever their size", () => {
		const sizes = [0.01, 0.7, 3, 45, 999, 12_345, 876_543];
		for (const min of [0, ...sizes, ...sizes.map((size) => -size)]) {
			for (const size of sizes) {
				const max = min + size;
				const ticks = axisTicks(min, max);
				expect(ticks).toHaveLength(5);
				expect(ticks[0]).toBeLessThanOrEqual(min);
				expect(ticks[4]).toBeGreaterThanOrEqual(max);
				if (min <= 0 && max >= 0) expect(ticks).toContain(0);
			}
		}
	});
});
