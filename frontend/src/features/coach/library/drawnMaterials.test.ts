import { describe, expect, it } from "vitest";
import type { DiagramFrame, DiagramItem, DrawnMaterial } from "@/api/coachMoves";
import { followDrawing } from "./drawnMaterials";

const cone: DiagramItem = { kind: "OBJECT", x: 1, y: 1, material: "CONES" };
const drawing = (...items: DiagramItem[]): DiagramFrame => ({ view: "FULL", note: null, items });
const of = (material: DrawnMaterial): DiagramItem => ({ ...cone, material });

describe("followDrawing", () => {
	it("adds, counts and removes what is on the court, balls included", () => {
		const one = followDrawing([], null, drawing(cone));
		expect(one).toEqual([{ item: "CONES", quantity: "1" }]);
		const more = followDrawing(
			one,
			drawing(cone),
			drawing(cone, cone, of("BANCO"), { kind: "BALL", x: 0, y: 0 }),
		);
		expect(more).toEqual([
			{ item: "BOLAS", quantity: "1" },
			{ item: "CONES", quantity: "2" },
			{ item: "BANCO", quantity: "1" },
		]);
		expect(followDrawing(one, drawing(cone), drawing())).toEqual([]);
	});

	it("leaves alone what the coach set by hand", () => {
		const typed = [{ item: "CONES", quantity: "10" }] as const;
		expect(followDrawing([...typed], drawing(cone), drawing(cone, cone))).toEqual(typed);
		expect(followDrawing([...typed], null, drawing(cone))).toEqual(typed);
		// Taken off the list: another cone does not bring it back.
		expect(followDrawing([], drawing(cone), drawing(cone, cone))).toEqual([]);
		// Not drawable, so never touched.
		const bibs = [{ item: "COLETES", quantity: "5" }] as const;
		expect(followDrawing([...bibs], null, drawing())).toEqual(bibs);
	});
});
