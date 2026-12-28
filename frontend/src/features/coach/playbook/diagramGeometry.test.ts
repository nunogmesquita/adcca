import { describe, expect, it } from "vitest";
import type { DiagramFrame, DiagramItem } from "@/api/coachMoves";
import {
	arrowCurve,
	arrowHead,
	arrowOps,
	courtOps,
	frameBox,
	frameOps,
	itemOps,
	legendOps,
	length,
	PALETTES,
	viewBox,
	wave,
} from "./diagramGeometry";

const screen = PALETTES.screen;
const arrow = (style: DiagramItem["style"], bend = 0): DiagramItem => ({
	kind: "ARROW",
	x: 2,
	y: 10,
	toX: 18,
	toY: 10,
	style,
	bend,
});

describe("diagramGeometry", () => {
	it("draws a line from end to end, with no head", () => {
		const ops = arrowOps({ kind: "ARROW", style: "LINE", x: 2, y: 3, toX: 9, toY: 3 }, "#000");
		expect(ops).toHaveLength(1);
		const [op] = ops;
		expect(op?.op === "path" && [op.points[0], op.points.at(-1)]).toEqual([
			[2, 3],
			[9, 3],
		]);
	});

	it("frames the whole court or one half, with room for the goals", () => {
		expect(viewBox("FULL")).toEqual({ x: -1, y: -1, w: 42, h: 22 });
		expect(viewBox("HALF_ATTACK").x).toBe(20);
		expect(viewBox("HALF_DEFENCE").x).toBe(-1);
	});

	it("draws both penalty areas from the posts, 6 m out", () => {
		const paths = courtOps(screen).filter((o) => o.op === "path");
		const xs = paths.flatMap((o) => (o.op === "path" ? o.points.map((p) => p[0]) : []));
		expect(Math.min(...xs)).toBeCloseTo(-0.8);
		expect(xs.some((x) => Math.abs(x - 6) < 1e-9)).toBe(true);
		expect(xs.some((x) => Math.abs(x - 34) < 1e-9)).toBe(true);
	});

	it("points the head at the end of the arrow and stops the line short of it", () => {
		const head = arrowHead([0, 0], [10, 0]);
		expect(head[0]).toEqual([10, 0]);
		expect(head[1][0]).toBeCloseTo(9.1);
		const ops = arrowOps(arrow("PASS"), "#fff");
		const line = ops[0];
		expect(line.op).toBe("path");
		if (line.op === "path") expect(line.points[line.points.length - 1][0]).toBeLessThan(18);
		expect(ops[ops.length - 1].op).toBe("polygon");
	});

	it("tells a pass, a run, a dribble and a shot apart", () => {
		const [pass] = arrowOps(arrow("PASS"), "#fff");
		const [run] = arrowOps(arrow("RUN"), "#fff");
		const [dribble] = arrowOps(arrow("DRIBBLE"), "#fff");
		const shot = arrowOps(arrow("SHOT"), "#fff");
		expect(pass.op === "path" && pass.dash).toBeFalsy();
		expect(run.op === "path" && run.dash).toBeTruthy();
		expect(dribble.op === "path" && dribble.points.length).toBeGreaterThan(20);
		expect(shot.filter((o) => o.op === "path")).toHaveLength(2);
	});

	it("bows a bent arrow to one side and keeps both ends", () => {
		const curve = arrowCurve(arrow("RUN", 2));
		expect(curve[0]).toEqual([2, 10]);
		expect(curve[curve.length - 1]).toEqual([18, 10]);
		expect(Math.max(...curve.map((p) => p[1]))).toBeCloseTo(12, 0);
	});

	it("swings a dribble without moving its ends", () => {
		const line = wave([
			[0, 0],
			[10, 0],
		]);
		expect(line[0][1]).toBeCloseTo(0);
		expect(line[line.length - 1][1]).toBeCloseTo(0);
		expect(Math.max(...line.map((p) => Math.abs(p[1])))).toBeGreaterThan(0.2);
		expect(length(line)).toBeGreaterThan(10);
	});

	it("draws the ball as a football inside its circle, not a dot", () => {
		const ops = itemOps({ kind: "BALL", x: 10, y: 5 }, PALETTES.screen);
		expect(ops[0]).toMatchObject({ op: "circle", cx: 10, cy: 5, fill: "#ffffff" });
		const patches = ops.filter((o) => o.op === "polygon");
		expect(patches).toHaveLength(6);
		const r = ops[0]?.op === "circle" ? ops[0].r : 0;
		for (const patch of patches)
			for (const [x, y] of patch.points) expect(Math.hypot(x - 10, y - 5)).toBeLessThanOrEqual(r);
	});

	it("paints players over arrows and colours our keeper white", () => {
		const frame: DiagramFrame = {
			view: "FULL",
			note: null,
			items: [
				{ kind: "PLAYER", x: 1.5, y: 10, side: "OURS", label: "GR" },
				arrow("PASS"),
				{ kind: "PLAYER", x: 22, y: 10, side: "THEIRS", label: "4", number: 7 },
			],
		};
		const ops = frameOps(frame, PALETTES.print);
		const firstCircle = ops.findIndex((o) => o.op === "circle");
		expect(ops.findIndex((o) => o.op === "polygon")).toBeLessThan(firstCircle);
		const circles = ops.filter((o) => o.op === "circle");
		expect(circles[0].op === "circle" && circles[0].fill).toBe("#ffffff");
		expect(circles[1].op === "circle" && circles[1].fill).toBe("#ff9245");
		expect(ops.some((o) => o.op === "text" && o.text === "7")).toBe(true);
	});

	it("makes room under the court for the names of the colours that are on it", () => {
		const frame: DiagramFrame = {
			view: "HALF_ATTACK",
			note: null,
			items: [
				{ kind: "PLAYER", x: 25, y: 5, side: "OURS", label: "FX" },
				{ kind: "PLAYER", x: 30, y: 5, side: "PINK", label: "J" },
			],
		};
		expect(frameBox(frame)).toEqual(viewBox("HALF_ATTACK"));
		expect(legendOps(frame, PALETTES.screen)).toEqual([]);

		const teamNames = { OURS: "a".repeat(20), PINK: "b".repeat(20), BLUE: "Ninguém" };
		const names = legendOps({ ...frame, teamNames }, PALETTES.screen).filter(
			(o) => o.op === "text",
		);
		expect(names).toHaveLength(2);
		// Too long for one row: the second goes under the first, inside the picture.
		const box = frameBox({ ...frame, teamNames });
		expect(names[1]?.y).toBeGreaterThan(names[0]?.y ?? 0);
		expect(names[1]?.y).toBeLessThan(box.y + box.h);
	});
});
