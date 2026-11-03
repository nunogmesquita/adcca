import { describe, expect, it } from "vitest";
import type { DiagramFrame } from "@/api/coachMoves";
import {
	addItem,
	addStep,
	clampPoint,
	emptyFrame,
	moveItem,
	newArrow,
	newItem,
	nextLabel,
	nextStep,
} from "./diagramEdits";

const start: DiagramFrame = {
	view: "FULL",
	note: "Passe longo",
	items: [
		{ kind: "PLAYER", x: 1.5, y: 10, side: "OURS", label: "GR" },
		{ kind: "BALL", x: 2.4, y: 10.8 },
		{ kind: "PLAYER", x: 22, y: 10, side: "OURS", label: "PV" },
		{ kind: "ARROW", style: "PASS", x: 2.6, y: 10.6, toX: 19, toY: 13.5 },
		{ kind: "ARROW", style: "RUN", x: 22, y: 10.3, toX: 19.5, toY: 12.8 },
	],
};

describe("diagramEdits", () => {
	it("names players in the usual order and keeps points on the court", () => {
		let frame = emptyFrame();
		frame = addItem(frame, newItem(frame, "OURS", 10, 10)!);
		expect(nextLabel(frame, "OURS")).toBe("AD");
		expect(nextLabel(frame, "THEIRS")).toBe("1");
		expect(newItem(frame, "KEEPER", 1, 10)?.label).toBe("GR");
		expect(clampPoint(-9, 30.04)).toEqual([-3, 23]);
		expect(newItem(frame, "PASS", 1, 1)).toBeNull();
	});

	it("moves an arrow by both ends", () => {
		const frame = addItem(emptyFrame(), newArrow("RUN", [5, 5], [10, 5]));
		const moved = moveItem(frame, 0, 1, 2).items[0];
		expect([moved?.x, moved?.y, moved?.toX, moved?.toY]).toEqual([6, 7, 11, 7]);
	});

	it("starts the next step where the runs and the pass ended", () => {
		const next = nextStep(start);
		expect(next.note).toBeNull();
		expect(next.items.some((i) => i.kind === "ARROW")).toBe(false);
		expect(next.items.find((i) => i.kind === "BALL")).toMatchObject({ x: 19, y: 13.5 });
		expect(next.items.find((i) => i.label === "PV")).toMatchObject({ x: 19.5, y: 12.8 });
		expect(next.items.find((i) => i.label === "GR")).toMatchObject({ x: 1.5, y: 10 });
	});

	it("adds at most four steps", () => {
		let frames = [start];
		for (let i = 0; i < 6; i++) frames = addStep(frames, frames.length - 1);
		expect(frames).toHaveLength(4);
	});
});
