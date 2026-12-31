import { describe, expect, it } from "vitest";
import { fitLabels } from "./axisLabels";

/** Labels 20 wide, one every [step], the first at 20. */
const row = (count: number, step: number) =>
	Array.from({ length: count }, (_, index) => ({ x: 20 + index * step, width: 20 }));

describe("fitLabels", () => {
	it("shows them all when there is room", () => {
		expect(fitLabels(row(3, 40), 200, 5)).toEqual([
			{ index: 0, x: 20 },
			{ index: 1, x: 60 },
			{ index: 2, x: 100 },
		]);
	});

	it("leaves out the ones in the way, counting from the last", () => {
		expect(fitLabels(row(4, 15), 200, 5).map(({ index }) => index)).toEqual([1, 3]);
		expect(fitLabels(row(4, 15), 200, 15).map(({ index }) => index)).toEqual([0, 3]);
	});

	it("moves the last one in when it would stick out, and drops others that would", () => {
		const labels = [
			{ x: 5, width: 20 },
			{ x: 95, width: 20 },
		];
		expect(fitLabels(labels, 100, 5)).toEqual([{ index: 1, x: 90 }]);
	});
});
