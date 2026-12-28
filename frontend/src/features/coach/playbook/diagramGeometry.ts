import {
	type CourtView,
	type DiagramFrame,
	type DiagramItem,
	type DrawnMaterial,
	PLAYER_SIDES,
	type PlayerSide,
} from "@/api/coachMoves";

/**
 * Turns a step of a move into plain shapes, in metres on the 40×20 court, so the screen (SVG) and the
 * printed page (jsPDF) draw exactly the same thing. Ours attack to the right.
 */

export type Point = readonly [number, number];

export type DrawOp =
	| { op: "rect"; x: number; y: number; w: number; h: number; fill: string; alpha?: number }
	| {
			op: "circle";
			cx: number;
			cy: number;
			r: number;
			fill: string;
			stroke?: string;
			width?: number;
	  }
	| {
			op: "path";
			points: Point[];
			stroke: string;
			width: number;
			dash?: readonly number[];
			closed?: boolean;
			alpha?: number;
	  }
	| { op: "polygon"; points: Point[]; fill: string }
	| {
			op: "text";
			x: number;
			y: number;
			text: string;
			size: number;
			fill: string;
			bold: boolean;
			/** Starts at x instead of being centred on it. */
			start?: boolean;
	  };

export type DiagramTheme = "screen" | "print";

export interface Palette {
	floor: string;
	line: string;
	lineAlpha: number;
	/** Each side's colour, and what is written on it. */
	sides: Record<PlayerSide, { fill: string; ink: string }>;
	goalkeeper: string;
	goalkeeperInk: string;
	ink: string;
	zone: string;
	zoneAlpha: number;
	/** Cones, barriers and the like, apart from both teams' colours. */
	object: string;
}

/** The colours beyond ours and theirs. They differ in lightness too, and none is the material's yellow. */
const MORE_SIDES = {
	BLUE: { fill: "#5ab4ff", ink: "#22293c" },
	GREEN: { fill: "#3fae6a", ink: "#22293c" },
	PINK: { fill: "#f7b6e6", ink: "#22293c" },
};

/** Screen courts are navy like the live game; printed ones pale, to save ink. Red and orange differ in lightness too. */
export const PALETTES: Record<DiagramTheme, Palette> = {
	screen: {
		floor: "#22293c",
		line: "#ffffff",
		lineAlpha: 0.78,
		sides: {
			OURS: { fill: "#d42020", ink: "#ffffff" },
			THEIRS: { fill: "#ff9245", ink: "#22293c" },
			...MORE_SIDES,
		},
		goalkeeper: "#ffffff",
		goalkeeperInk: "#22293c",
		ink: "#ffffff",
		zone: "#ff9245",
		zoneAlpha: 0.3,
		object: "#ffd93b",
	},
	print: {
		floor: "#eef1f6",
		line: "#22293c",
		lineAlpha: 1,
		sides: {
			OURS: { fill: "#b30909", ink: "#ffffff" },
			THEIRS: { fill: "#ff9245", ink: "#22293c" },
			...MORE_SIDES,
		},
		goalkeeper: "#ffffff",
		goalkeeperInk: "#22293c",
		ink: "#22293c",
		zone: "#ffd8bb",
		zoneAlpha: 1,
		object: "#7a5c00",
	},
};

export const COURT_LENGTH = 40;
export const COURT_WIDTH = 20;

/** The part of the court a view shows, with room for a goal or a corner taker outside the lines. */
export function viewBox(view: CourtView): { x: number; y: number; w: number; h: number } {
	const pad = 1;
	if (view === "HALF_ATTACK") return { x: 20, y: -pad, w: 20 + pad, h: COURT_WIDTH + 2 * pad };
	if (view === "HALF_DEFENCE") return { x: -pad, y: -pad, w: 20 + pad, h: COURT_WIDTH + 2 * pad };
	return { x: -pad, y: -pad, w: COURT_LENGTH + 2 * pad, h: COURT_WIDTH + 2 * pad };
}

const LEGEND_SIZE = 0.9;
const LEGEND_ROW = 1.7;

/** Our goalkeeper, drawn white: a player of ours with the letters GR. */
export const isKeeper = (item: DiagramItem) =>
	item.kind === "PLAYER" && item.side === "OURS" && item.label?.toUpperCase() === "GR";

/** The colours with players on the court, in the order they are offered; the goalkeeper is apart. */
export const sidesOn = (frame: DiagramFrame): PlayerSide[] =>
	PLAYER_SIDES.filter((side) =>
		frame.items.some((item) => item.kind === "PLAYER" && item.side === side && !isKeeper(item)),
	);

/** Where each named colour goes under the court, in as many rows as they need. */
function legend(frame: DiagramFrame) {
	const box = viewBox(frame.view);
	let [x, row] = [0, 0];
	const entries = sidesOn(frame).flatMap((side) => {
		const name = frame.teamNames?.[side]?.trim();
		if (!name) return [];
		// Text cannot be measured here, so each letter is given ample room.
		const width = 1.4 + name.length * LEGEND_SIZE * 0.62;
		if (x > 0 && x + width > box.w - 1) [x, row] = [0, row + 1];
		const entry = {
			side,
			name,
			x: box.x + 0.5 + x,
			y: box.y + box.h + (row + 0.5) * LEGEND_ROW,
		};
		x += width + 0.8;
		return [entry];
	});
	return { entries, height: entries.length > 0 ? (row + 1) * LEGEND_ROW : 0 };
}

/** The view, with room under it for the names of the colours when they have any. */
export function frameBox(frame: DiagramFrame): ReturnType<typeof viewBox> {
	const box = viewBox(frame.view);
	return { ...box, h: box.h + legend(frame).height };
}

/** The names of the colours, on a strip under the court. */
export function legendOps(frame: DiagramFrame, palette: Palette): DrawOp[] {
	const { entries, height } = legend(frame);
	if (entries.length === 0) return [];
	const box = viewBox(frame.view);
	return [
		{ op: "rect", x: box.x, y: box.y + box.h, w: box.w, h: height, fill: palette.floor },
		...entries.flatMap(({ side, name, x, y }): DrawOp[] => [
			{ op: "circle", cx: x + 0.5, cy: y, r: 0.5, fill: palette.sides[side].fill },
			{
				op: "text",
				x: x + 1.3,
				y,
				text: name,
				size: LEGEND_SIZE,
				fill: palette.ink,
				bold: true,
				start: true,
			},
		]),
	];
}

export const PLAYER_RADIUS = 0.85;
const BALL_RADIUS = 0.275;
const HEAD_LENGTH = 0.9;
const HEAD_HALF_WIDTH = 0.45;
const ARROW_WIDTH = 0.16;
const RUN_DASH = [0.55, 0.4] as const;
const WAVE_LENGTH = 1.2;
const WAVE_AMPLITUDE = 0.3;
const SHOT_GAP = 0.16;
const BLOCK_LENGTH = 1.7;
const BLOCK_THICKNESS = 0.32;
const CURVE_STEPS = 24;

/** The court's markings: touchlines, halfway line, centre circle and spot, penalty areas, spots and goals. */
export function courtOps(palette: Palette): DrawOp[] {
	const line = { stroke: palette.line, width: 0.12, alpha: palette.lineAlpha };
	const ops: DrawOp[] = [
		{ op: "rect", x: -3, y: -3, w: COURT_LENGTH + 6, h: COURT_WIDTH + 6, fill: palette.floor },
		{
			op: "path",
			points: [
				[0, 0],
				[40, 0],
				[40, 20],
				[0, 20],
			],
			closed: true,
			...line,
		},
		{
			op: "path",
			points: [
				[20, 0],
				[20, 20],
			],
			...line,
		},
		{ op: "path", points: arc(20, 10, 3, 0, 360), closed: true, ...line },
		{ op: "circle", cx: 20, cy: 10, r: 0.15, fill: palette.line },
	];
	for (const end of [0, 40]) {
		const dir = end === 0 ? 1 : -1;
		// Two quarter circles of 6 m from the posts, joined by a straight line.
		const top = arc(end, 8.5, 6, dir === 1 ? -90 : 270, dir === 1 ? 0 : 180);
		const bottom = arc(end, 11.5, 6, dir === 1 ? 0 : 180, 90);
		ops.push({ op: "path", points: [...top, ...bottom], ...line });
		ops.push({ op: "circle", cx: end + dir * 6, cy: 10, r: 0.13, fill: palette.line });
		ops.push({ op: "circle", cx: end + dir * 10, cy: 10, r: 0.13, fill: palette.line });
		const back = end - dir * 0.8;
		ops.push({
			op: "path",
			points: [
				[end, 8.5],
				[back, 8.5],
				[back, 11.5],
				[end, 11.5],
			],
			...line,
		});
	}
	return ops;
}

/** Points along an arc, angles in degrees clockwise from the x axis (y grows downwards). */
export function arc(cx: number, cy: number, r: number, from: number, to: number): Point[] {
	const steps = Math.max(8, Math.round(Math.abs(to - from) / 6));
	return Array.from({ length: steps + 1 }, (_, i) => {
		const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
		return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
	});
}

/** Everything drawn on top of the court for one step, in the order it is painted. */
export function frameOps(frame: DiagramFrame, palette: Palette): DrawOp[] {
	const order: DiagramItem["kind"][] = [
		"ZONE",
		"OBJECT",
		"ARROW",
		"BLOCK",
		"PLAYER",
		"BALL",
		"TEXT",
	];
	return order.flatMap((kind) =>
		frame.items.filter((item) => item.kind === kind).flatMap((item) => itemOps(item, palette)),
	);
}

export function itemOps(item: DiagramItem, palette: Palette): DrawOp[] {
	switch (item.kind) {
		case "ZONE":
			return [
				{
					op: "rect",
					x: item.x,
					y: item.y,
					w: item.w ?? 4,
					h: item.h ?? 4,
					fill: palette.zone,
					alpha: palette.zoneAlpha,
				},
			];
		case "ARROW":
			return arrowOps(item, palette.ink);
		case "BLOCK":
			return [{ op: "polygon", points: blockPoints(item), fill: palette.ink }];
		case "PLAYER":
			return playerOps(item, palette);
		case "BALL":
			return ballOps(item.x, item.y, BALL_RADIUS);
		case "OBJECT":
			return item.material ? objectOps(item, item.material, palette) : [];
		case "TEXT":
			return [
				{
					op: "text",
					x: item.x,
					y: item.y,
					text: item.text ?? "",
					size: 0.9,
					fill: palette.ink,
					bold: true,
				},
			];
	}
}

/** The room each object takes, in metres along and across, before it is turned. */
export const OBJECT_SIZE: Record<DrawnMaterial, readonly [number, number]> = {
	BALIZAS: [1.2, 3],
	MINI_BALIZAS: [0.8, 1.5],
	BARREIRAS: [0.7, 1.5],
	ESCADA_COORDENACAO: [4, 0.8],
	SINALIZADORES: [0.8, 0.8],
	CONES: [1.1, 1.3],
	ESTACAS: [0.8, 1.8],
	ARCOS: [1.3, 1.3],
	BANCO: [2.6, 0.7],
};

/** The objects that look different when turned. */
export const TURNABLE: readonly DrawnMaterial[] = [
	"BALIZAS",
	"MINI_BALIZAS",
	"BARREIRAS",
	"ESCADA_COORDENACAO",
	"BANCO",
];

/** A piece of training material, drawn around its middle and turned by the item's angle. */
function objectOps(item: DiagramItem, material: DrawnMaterial, palette: Palette): DrawOp[] {
	const a = ((item.angle ?? 0) * Math.PI) / 180;
	const on = ([x, y]: Point): Point => [
		item.x + x * Math.cos(a) - y * Math.sin(a),
		item.y + x * Math.sin(a) + y * Math.cos(a),
	];
	const line = (points: Point[], stroke: string, width = 0.12, closed = false): DrawOp => ({
		op: "path",
		points: points.map(on),
		stroke,
		width,
		closed,
	});
	const fill = (points: Point[], colour: string): DrawOp => ({
		op: "polygon",
		points: points.map(on),
		fill: colour,
	});
	const [w, h] = OBJECT_SIZE[material];
	const [x, y] = [w / 2, h / 2];
	const { ink, object, floor } = palette;
	switch (material) {
		case "BALIZAS":
		case "MINI_BALIZAS": {
			// Seen from above, open to the right: the net narrows towards the back.
			const back = y * 0.8;
			const net = [-0.5, 0, 0.5].map((at) =>
				line(
					[
						[-x, at * 2 * back * 0.6],
						[x, at * 2 * y * 0.6],
					],
					ink,
					0.05,
				),
			);
			const across = line(
				[
					[0, -(y + back) / 2],
					[0, (y + back) / 2],
				],
				ink,
				0.05,
			);
			const frame: Point[] = [
				[x, -y],
				[-x, -back],
				[-x, back],
				[x, y],
			];
			return [
				...net,
				across,
				line(frame, ink, 0.12),
				line([[x, -y] as const, [x, y] as const], ink, 0.24),
			];
		}
		case "BARREIRAS":
			return [
				line([[0, -y] as const, [0, y] as const], object, 0.22),
				line([[-x, -y] as const, [x, -y] as const], object),
				line([[-x, y] as const, [x, y] as const], object),
			];
		case "ESCADA_COORDENACAO":
			return [
				line([[-x, -y] as const, [x, -y] as const], object),
				line([[-x, y] as const, [x, y] as const], object),
				...Array.from({ length: 9 }, (_, i) => {
					const at = -x + (w * i) / 8;
					return line([[at, -y] as const, [at, y] as const], object, 0.08);
				}),
			];
		case "SINALIZADORES":
			return [
				{ op: "circle", cx: item.x, cy: item.y, r: x, fill: object },
				{ op: "circle", cx: item.x, cy: item.y, r: x * 0.35, fill: floor },
			];
		case "CONES":
			return [
				fill(
					[
						[0.1, -y],
						[0.38, 0.4],
						[-0.38, 0.4],
						[-0.1, -y],
					],
					object,
				),
				fill(
					[
						[x, 0.4],
						[x, y],
						[-x, y],
						[-x, 0.4],
					],
					object,
				),
			];
		case "ESTACAS":
			return [
				line([[0, -y] as const, [0, y - 0.3] as const], object),
				fill(
					[
						[0.12, y - 0.45],
						[x, y],
						[-x, y],
						[-0.12, y - 0.45],
					],
					object,
				),
			];
		case "ARCOS":
			return [line(arc(0, 0, x - 0.06, 0, 360), object, 0.14, true)];
		case "BANCO":
			return [
				fill(
					[
						[-x, -y],
						[x, -y],
						[x, y],
						[-x, y],
					],
					object,
				),
				line([[-x, 0] as const, [x, 0] as const], floor, 0.08),
				...[-0.6, 0.6].map((at) =>
					line([[at * x, -y] as const, [at * x, y] as const], floor, 0.08),
				),
			];
	}
}

/** A football: white, with a dark pentagon in the middle and the seams running to five more at its edge. */
export function ballOps(cx: number, cy: number, r: number): DrawOp[] {
	const ink = "#22293c";
	const on = (degrees: number, distance: number): Point => {
		const a = (degrees * Math.PI) / 180;
		return [cx + Math.cos(a) * distance * r, cy + Math.sin(a) * distance * r];
	};
	const corners = [-90, -18, 54, 126, 198];
	return [
		{ op: "circle", cx, cy, r, fill: "#ffffff", stroke: ink, width: r * 0.14 },
		...corners.map(
			(a): DrawOp => ({
				op: "path",
				points: [on(a, 0.38), on(a, 0.72)],
				stroke: ink,
				width: r * 0.1,
			}),
		),
		...corners.map(
			(a): DrawOp => ({
				op: "polygon",
				points: [on(a, 0.66), on(a - 24, 0.96), on(a + 24, 0.96)],
				fill: ink,
			}),
		),
		{ op: "polygon", points: corners.map((a) => on(a, 0.4)), fill: ink },
	];
}

function playerOps(item: DiagramItem, palette: Palette): DrawOp[] {
	const label = item.label ?? "";
	const keeper = isKeeper(item);
	const { fill, ink } = keeper
		? { fill: palette.goalkeeper, ink: palette.goalkeeperInk }
		: palette.sides[item.side ?? "OURS"];
	const ops: DrawOp[] = [
		{
			op: "circle",
			cx: item.x,
			cy: item.y,
			r: PLAYER_RADIUS,
			fill,
			...(keeper ? { stroke: palette.goalkeeperInk, width: 0.1 } : {}),
		},
		{
			op: "text",
			x: item.x,
			y: item.y,
			text: label,
			size: label.length > 2 ? 0.6 : 0.72,
			fill: ink,
			bold: true,
		},
	];
	if (item.number != null) {
		ops.push({
			op: "text",
			x: item.x,
			y: item.y + PLAYER_RADIUS + 0.55,
			text: String(item.number),
			size: 0.6,
			fill: palette.ink,
			bold: false,
		});
	}
	return ops;
}

/** The line an arrow follows: straight, or bowed by `bend` metres at its middle. */
export function arrowCurve(item: DiagramItem): Point[] {
	const from: Point = [item.x, item.y];
	const to: Point = [item.toX ?? item.x, item.toY ?? item.y];
	const bend = item.bend ?? 0;
	if (bend === 0) return [from, to];
	const [nx, ny] = normal(from, to);
	const control: Point = [
		(from[0] + to[0]) / 2 + nx * bend * 2,
		(from[1] + to[1]) / 2 + ny * bend * 2,
	];
	return Array.from({ length: CURVE_STEPS + 1 }, (_, i) => {
		const t = i / CURVE_STEPS;
		const u = 1 - t;
		return [
			u * u * from[0] + 2 * u * t * control[0] + t * t * to[0],
			u * u * from[1] + 2 * u * t * control[1] + t * t * to[1],
		] as const;
	});
}

export function arrowOps(item: DiagramItem, ink: string): DrawOp[] {
	const curve = arrowCurve(item);
	if (item.style === "LINE")
		return [{ op: "path", points: curve, stroke: ink, width: ARROW_WIDTH }];
	if (length(curve) < HEAD_LENGTH * 1.5) return [];
	const body = trimEnd(curve, HEAD_LENGTH * 0.8);
	const tip = at(curve, curve.length - 1);
	const head = arrowHead(at(curve, curve.length - 2), tip);
	const ops: DrawOp[] = [];
	switch (item.style ?? "PASS") {
		case "PASS":
			ops.push({ op: "path", points: body, stroke: ink, width: ARROW_WIDTH });
			break;
		case "RUN":
			ops.push({ op: "path", points: body, stroke: ink, width: ARROW_WIDTH, dash: RUN_DASH });
			break;
		case "DRIBBLE":
			ops.push({ op: "path", points: wave(body), stroke: ink, width: ARROW_WIDTH });
			break;
		case "SHOT":
			ops.push({
				op: "path",
				points: offset(body, SHOT_GAP),
				stroke: ink,
				width: ARROW_WIDTH * 0.75,
			});
			ops.push({
				op: "path",
				points: offset(body, -SHOT_GAP),
				stroke: ink,
				width: ARROW_WIDTH * 0.75,
			});
			break;
	}
	ops.push({ op: "polygon", points: head, fill: ink });
	return ops;
}

/** A filled triangle whose point is `tip`, pointing away from `before`. */
export function arrowHead(before: Point, tip: Point): Point[] {
	const [dx, dy] = unit(before, tip);
	const baseX = tip[0] - dx * HEAD_LENGTH;
	const baseY = tip[1] - dy * HEAD_LENGTH;
	return [
		tip,
		[baseX - dy * HEAD_HALF_WIDTH, baseY + dx * HEAD_HALF_WIDTH],
		[baseX + dy * HEAD_HALF_WIDTH, baseY - dx * HEAD_HALF_WIDTH],
	];
}

function blockPoints(item: DiagramItem): Point[] {
	const a = ((item.angle ?? 0) * Math.PI) / 180;
	// The bar stands across the angle's direction: angle 0 is a vertical bar.
	const along: Point = [Math.sin(a), -Math.cos(a)];
	const across: Point = [Math.cos(a), Math.sin(a)];
	const l = BLOCK_LENGTH / 2;
	const t = BLOCK_THICKNESS / 2;
	return [
		[item.x + along[0] * l + across[0] * t, item.y + along[1] * l + across[1] * t],
		[item.x + along[0] * l - across[0] * t, item.y + along[1] * l - across[1] * t],
		[item.x - along[0] * l - across[0] * t, item.y - along[1] * l - across[1] * t],
		[item.x - along[0] * l + across[0] * t, item.y - along[1] * l + across[1] * t],
	];
}

/** Resamples a line every few centimetres and swings it side to side, for a dribble. */
export function wave(points: Point[]): Point[] {
	const total = length(points);
	const steps = Math.max(8, Math.round(total / 0.15));
	return Array.from({ length: steps + 1 }, (_, i) => {
		const s = (total * i) / steps;
		const [p, dir] = pointAt(points, s);
		const swing = Math.sin((2 * Math.PI * s) / WAVE_LENGTH) * WAVE_AMPLITUDE;
		// Fade the swing in and out so both ends sit on the line.
		const fade = Math.min(1, s / 0.6, (total - s) / 0.6);
		return [p[0] - dir[1] * swing * fade, p[1] + dir[0] * swing * fade] as const;
	});
}

function offset(points: Point[], by: number): Point[] {
	return points.map((p, i) => {
		const a = at(points, Math.max(0, i - 1));
		const b = at(points, Math.min(points.length - 1, i + 1));
		const [nx, ny] = normal(a, b);
		return [p[0] + nx * by, p[1] + ny * by] as const;
	});
}

function trimEnd(points: Point[], by: number): Point[] {
	const total = length(points);
	const [end] = pointAt(points, Math.max(0, total - by));
	const kept: Point[] = [];
	let run = 0;
	for (let i = 0; i < points.length; i++) {
		if (i > 0) run += distance(at(points, i - 1), at(points, i));
		if (run >= total - by) break;
		kept.push(at(points, i));
	}
	return [...kept, end];
}

/** The point `s` metres along a line, and which way the line goes there. */
export function pointAt(points: Point[], s: number): [Point, Point] {
	let run = 0;
	for (let i = 1; i < points.length; i++) {
		const a = at(points, i - 1);
		const b = at(points, i);
		const d = distance(a, b);
		if (run + d >= s || i === points.length - 1) {
			const t = d === 0 ? 0 : Math.min(1, (s - run) / d);
			return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], unit(a, b)];
		}
		run += d;
	}
	return [at(points, 0), [1, 0]];
}

/** A point of a line, falling back to its start (or the origin) past either end. */
function at(points: Point[], i: number): Point {
	return points[i] ?? points[0] ?? [0, 0];
}

export function length(points: Point[]): number {
	let total = 0;
	for (let i = 1; i < points.length; i++) total += distance(at(points, i - 1), at(points, i));
	return total;
}

function distance(a: Point, b: Point): number {
	return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function unit(a: Point, b: Point): Point {
	const d = distance(a, b) || 1;
	return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
}

function normal(a: Point, b: Point): Point {
	const [dx, dy] = unit(a, b);
	return [-dy, dx];
}
