import type { DiagramFrame, DiagramItem } from "@/api/coachMoves";
import { arrowOf, nextStep } from "./diagramEdits";
import { arrowCurve, length, type Point, pointAt } from "./diagramGeometry";

/** How long each step stands still, how long it takes to become the next, and the pause at the end. */
export const HOLD_MS = 1000;
export const MOVE_MS = 2400;
export const END_MS = 1500;

/** One moment of a move being played: what to draw, and which step it belongs to. */
export interface Moment {
	readonly frame: DiagramFrame;
	readonly step: number;
}

/** The steps a move goes through; arrows on the last one are played too, to where they lead. */
function stops(frames: readonly DiagramFrame[]): DiagramFrame[] {
	const last = frames.at(-1);
	const moves = last?.items.some((item) => arrowOf(last, item));
	return last && moves ? [...frames, nextStep(last)] : [...frames];
}

export function animationLength(frames: readonly DiagramFrame[]): number {
	return (stops(frames).length - 1) * (HOLD_MS + MOVE_MS) + END_MS;
}

/** What the court shows `ms` after the move starts playing. */
export function momentAt(frames: readonly DiagramFrame[], ms: number): Moment {
	const all = stops(frames);
	const leg = Math.min(all.length - 1, Math.floor(Math.max(0, ms) / (HOLD_MS + MOVE_MS)));
	const from = all[leg] ?? { view: "FULL", note: null, items: [] };
	const to = all[leg + 1];
	const step = Math.min(leg, frames.length - 1);
	const moved = (ms - leg * (HOLD_MS + MOVE_MS) - HOLD_MS) / MOVE_MS;
	if (!to || moved <= 0) return { frame: from, step };
	return { frame: between(from, to, ease(Math.min(1, moved))), step };
}

/** The moments a recording needs: one for each pause, and `perSecond` of them while things move. */
export function recording(
	frames: readonly DiagramFrame[],
	perSecond: number,
): { frame: DiagramFrame; ms: number }[] {
	const legs = stops(frames).length - 1;
	const count = Math.round((MOVE_MS / 1000) * perSecond);
	const shots: { frame: DiagramFrame; ms: number }[] = [];
	for (let leg = 0; leg < legs; leg++) {
		const start = leg * (HOLD_MS + MOVE_MS);
		shots.push({ frame: momentAt(frames, start).frame, ms: HOLD_MS });
		for (let i = 1; i < count; i++) {
			const at = start + HOLD_MS + (MOVE_MS * i) / count;
			shots.push({ frame: momentAt(frames, at).frame, ms: MOVE_MS / count });
		}
	}
	shots.push({ frame: momentAt(frames, animationLength(frames)).frame, ms: END_MS });
	return shots;
}

/** Slow at both ends, like someone starting and stopping a run. */
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** `from` on its way to `to`: arrows stay in sight, and everything found in both travels. */
function between(from: DiagramFrame, to: DiagramFrame, t: number): DiagramFrame {
	const targets = pairs(from, to);
	return {
		...from,
		items: from.items.map((item) =>
			item.kind === "ARROW" ? item : travel(from, item, targets.get(item), t),
		),
	};
}

/** The same thing in the next step: a player by side and letters, the rest by kind, in the order drawn. */
function pairs(from: DiagramFrame, to: DiagramFrame): Map<DiagramItem, DiagramItem> {
	const key = (item: DiagramItem) =>
		[item.kind, item.side, item.label, item.kind === "TEXT" ? item.text : ""].join("|");
	const left = [...to.items];
	const found = new Map<DiagramItem, DiagramItem>();
	for (const item of from.items) {
		const index = left.findIndex((other) => key(other) === key(item));
		const match = left[index];
		if (!match) continue;
		found.set(item, match);
		left.splice(index, 1);
	}
	return found;
}

function travel(
	frame: DiagramFrame,
	item: DiagramItem,
	target: DiagramItem | undefined,
	t: number,
): DiagramItem {
	const arrow = arrowOf(frame, item);
	const path: Point[] = arrow ? arrowCurve(arrow) : [[item.x, item.y]];
	const start = path[0] ?? [item.x, item.y];
	const end = path.at(-1) ?? start;
	const goal = target ?? { ...item, x: end[0], y: end[1] };
	const [on] = arrow ? pointAt(path, length(path) * t) : [start];
	// The arrow gives the way; what it misses at either end is made up little by little.
	return {
		...item,
		x: on[0] + mix(item.x - start[0], goal.x - end[0], t),
		y: on[1] + mix(item.y - start[1], goal.y - end[1], t),
		...(item.angle != null && { angle: mix(item.angle, goal.angle ?? item.angle, t) }),
		...(item.w != null && { w: mix(item.w, goal.w ?? item.w, t) }),
		...(item.h != null && { h: mix(item.h, goal.h ?? item.h, t) }),
	};
}
