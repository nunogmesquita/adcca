import { describe, expect, it } from "vitest";
import type { DiagramFrame, DiagramItem } from "@/api/coachMoves";
import { animationLength, END_MS, HOLD_MS, MOVE_MS, momentAt, recording } from "./moveAnimation";

const player = (label: string, x: number, y: number): DiagramItem => ({
	kind: "PLAYER",
	side: "OURS",
	label,
	x,
	y,
});
const step = (...items: DiagramItem[]): DiagramFrame => ({ view: "FULL", note: null, items });
const find = (frame: DiagramFrame, label: string) => frame.items.find((i) => i.label === label);
const HALFWAY = HOLD_MS + MOVE_MS / 2;

describe("moveAnimation", () => {
	it("holds each step, then slides players without an arrow straight to their next place", () => {
		const frames = [step(player("FX", 10, 10)), step(player("FX", 20, 14))];
		expect(find(momentAt(frames, HOLD_MS - 1).frame, "FX")).toMatchObject({ x: 10, y: 10 });
		expect(find(momentAt(frames, HALFWAY).frame, "FX")).toMatchObject({ x: 15, y: 12 });
		expect(momentAt(frames, HOLD_MS + MOVE_MS)).toMatchObject({ step: 1, frame: frames[1] });
		expect(animationLength(frames)).toBe(HOLD_MS + MOVE_MS + END_MS);
	});

	it("follows a curved run, and still ends where the next step has the player", () => {
		const run: DiagramItem = {
			kind: "ARROW",
			style: "RUN",
			x: 10,
			y: 10,
			toX: 20,
			toY: 10,
			bend: 3,
		};
		const frames = [step(player("PV", 10, 10), run), step(player("PV", 21, 11))];
		expect(find(momentAt(frames, HALFWAY).frame, "PV")?.y).toBeGreaterThan(12);
		const end = find(momentAt(frames, HOLD_MS + MOVE_MS - 0.01).frame, "PV");
		expect(end?.x).toBeCloseTo(21, 1);
		expect(end?.y).toBeCloseTo(11, 1);
	});

	it("sends the ball along the pass while the passer stays, on the last step too", () => {
		const pass: DiagramItem = { kind: "ARROW", style: "PASS", x: 10, y: 10, toX: 30, toY: 10 };
		const last = step(player("FX", 10, 10), { kind: "BALL", x: 10.5, y: 10 }, pass);
		const frames = [step(player("FX", 5, 10)), last];
		const during = momentAt(frames, HOLD_MS + MOVE_MS + HALFWAY);
		expect(during.step).toBe(1);
		expect(during.frame.items.find((i) => i.kind === "BALL")?.x).toBeCloseTo(20.25, 1);
		expect(find(during.frame, "FX")).toMatchObject({ x: 10, y: 10 });
		expect(
			momentAt(frames, animationLength(frames)).frame.items.some((i) => i.kind === "ARROW"),
		).toBe(false);
	});

	it("records one picture for a pause and many while things move, adding up to the whole", () => {
		const frames = [step(player("FX", 10, 10)), step(player("FX", 20, 14))];
		const shots = recording(frames, 10);
		expect(shots).toHaveLength(1 + 24 + 1);
		expect(shots[0]?.ms).toBe(HOLD_MS);
		expect(shots.at(-1)).toMatchObject({ frame: frames[1], ms: END_MS });
	});
});
