import type { DiagramFrame, DiagramItem, DrawnMaterial, PlayerSide } from "@/api/coachMoves";
import { DRAWN_MATERIALS, MAX_FRAMES, MAX_ITEMS, PLAYER_SIDES } from "@/api/coachMoves";
import { COURT_LENGTH, COURT_WIDTH, isKeeper } from "./diagramGeometry";

/** What a tap on the court adds. "SELECT" picks and drags what is there instead. */
export type DiagramTool =
	| "SELECT"
	| PlayerSide
	| "KEEPER"
	| "BALL"
	| "PASS"
	| "RUN"
	| "DRIBBLE"
	| "SHOT"
	| "LINE"
	| "BLOCK"
	| "ZONE"
	| "TEXT"
	| DrawnMaterial;

export const ARROW_TOOLS = ["PASS", "RUN", "DRIBBLE", "SHOT", "LINE"] as const;
export type ArrowTool = (typeof ARROW_TOOLS)[number];

export const isArrowTool = (tool: DiagramTool): tool is ArrowTool =>
	(ARROW_TOOLS as readonly string[]).includes(tool);

export const isMaterial = (tool: DiagramTool): tool is DrawnMaterial =>
	(DRAWN_MATERIALS as readonly string[]).includes(tool);

/** The colours a player can have in an exercise; the goalkeeper is white. */
export const PLAYER_COLOURS = [...PLAYER_SIDES, "KEEPER"] as const;
export type PlayerColour = (typeof PLAYER_COLOURS)[number];

export const isSide = (tool: DiagramTool): tool is PlayerSide =>
	(PLAYER_SIDES as readonly string[]).includes(tool);

export const colourOf = (item: DiagramItem): PlayerColour =>
	isKeeper(item) ? "KEEPER" : (item.side ?? "OURS");

/** Our outfield players in the order a coach usually places them; then letters run out and it is "J". */
const OUR_LABELS = ["FX", "AD", "AE", "PV"];
const MARGIN = 3;

export const emptyFrame = (): DiagramFrame => ({ view: "FULL", note: null, items: [] });

/** Keeps a point within the court and the little room outside it the backend accepts. */
export function clampPoint(x: number, y: number): [number, number] {
	const round = (v: number) => Math.round(v * 10) / 10;
	return [
		round(Math.min(COURT_LENGTH + MARGIN, Math.max(-MARGIN, x))),
		round(Math.min(COURT_WIDTH + MARGIN, Math.max(-MARGIN, y))),
	];
}

const isJoker = (name?: string) => /joker|jóquer/i.test(name ?? "");

/**
 * The next free label for a player on that side: FX, AD, AE, PV for ours; 1 to 5, then GR, for theirs;
 * 1, 2, 3… for the other colours. Jokers are all J.
 */
export function nextLabel(frame: DiagramFrame, side: PlayerSide): string {
	if (isJoker(frame.teamNames?.[side])) return "J";
	const used = new Set(
		frame.items.filter((i) => i.kind === "PLAYER" && i.side === side).map((i) => i.label ?? ""),
	);
	if (side !== "OURS" && side !== "THEIRS") {
		let next = 1;
		while (used.has(String(next))) next++;
		return String(next);
	}
	const options = side === "OURS" ? OUR_LABELS : ["1", "2", "3", "4", "5", "GR"];
	return options.find((label) => !used.has(label)) ?? (side === "OURS" ? "J" : "X");
}

/** The item a tap with `tool` makes at (x, y); arrows are made by dragging instead. */
export function newItem(
	frame: DiagramFrame,
	tool: DiagramTool,
	x: number,
	y: number,
): DiagramItem | null {
	const [px, py] = clampPoint(x, y);
	if (isSide(tool)) {
		return { kind: "PLAYER", x: px, y: py, side: tool, label: nextLabel(frame, tool) };
	}
	switch (tool) {
		case "KEEPER":
			return { kind: "PLAYER", x: px, y: py, side: "OURS", label: "GR" };
		case "BALL":
			return { kind: "BALL", x: px, y: py };
		case "BLOCK":
			return { kind: "BLOCK", x: px, y: py, angle: 0 };
		case "ZONE": {
			const [left, top] = clampPoint(px - 2, py - 2);
			return { kind: "ZONE", x: left, y: top, w: 4, h: 4 };
		}
		case "TEXT":
			return { kind: "TEXT", x: px, y: py, text: "Texto" };
		default:
			return isMaterial(tool) ? { kind: "OBJECT", x: px, y: py, material: tool, angle: 0 } : null;
	}
}

export function newArrow(
	tool: ArrowTool,
	from: [number, number],
	to: [number, number],
): DiagramItem {
	const [x, y] = clampPoint(...from);
	const [toX, toY] = clampPoint(...to);
	return { kind: "ARROW", style: tool, x, y, toX, toY, bend: 0 };
}

export function addItem(frame: DiagramFrame, item: DiagramItem): DiagramFrame {
	if (frame.items.length >= MAX_ITEMS) return frame;
	return { ...frame, items: [...frame.items, item] };
}

export function updateItem(
	frame: DiagramFrame,
	index: number,
	patch: Partial<DiagramItem>,
): DiagramFrame {
	return {
		...frame,
		items: frame.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
	};
}

/**
 * Says who the players of a colour are. Once they are jokers, those already on the court trade the
 * number they were given for a J.
 */
export function nameTeam(frame: DiagramFrame, side: PlayerSide, name: string): DiagramFrame {
	const jokers = isJoker(name) && !isJoker(frame.teamNames?.[side]);
	return {
		...frame,
		teamNames: { ...frame.teamNames, [side]: name },
		items: frame.items.map((item) =>
			jokers && item.kind === "PLAYER" && item.side === side && /^\d+$/.test(item.label ?? "")
				? { ...item, label: "J" }
				: item,
		),
	};
}

/**
 * Gives the players among the picked items another colour. They keep their letters, but for the
 * goalkeeper, who is told by them.
 */
export function recolour(
	frame: DiagramFrame,
	indexes: readonly number[],
	colour: PlayerColour,
): DiagramFrame {
	return indexes.reduce((now, index) => {
		const item = now.items[index];
		if (item?.kind !== "PLAYER" || colourOf(item) === colour) return now;
		if (colour === "KEEPER") return updateItem(now, index, { side: "OURS", label: "GR" });
		const wasGr = colour === "OURS" && item.label?.toUpperCase() === "GR";
		const label = wasGr ? nextLabel(now, colour) : item.label;
		return updateItem(now, index, { side: colour, label });
	}, frame);
}

export function removeItems(frame: DiagramFrame, indexes: readonly number[]): DiagramFrame {
	return { ...frame, items: frame.items.filter((_, i) => !indexes.includes(i)) };
}

/** Moves an item by (dx, dy) metres; an arrow moves both of its ends. */
export function moveItem(frame: DiagramFrame, index: number, dx: number, dy: number): DiagramFrame {
	const item = frame.items[index];
	if (!item) return frame;
	const [x, y] = clampPoint(item.x + dx, item.y + dy);
	if (item.kind !== "ARROW") return updateItem(frame, index, { x, y });
	const [toX, toY] = clampPoint((item.toX ?? item.x) + dx, (item.toY ?? item.y) + dy);
	return updateItem(frame, index, { x, y, toX, toY });
}

export function moveItems(
	frame: DiagramFrame,
	indexes: readonly number[],
	dx: number,
	dy: number,
): DiagramFrame {
	return indexes.reduce((moved, index) => moveItem(moved, index, dx, dy), frame);
}

export const ZONE_CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type ZoneCorner = (typeof ZONE_CORNERS)[number];

/** Where a zone's corner is, and the one across from it, which stays put while it is dragged. */
export function zoneCorner(zone: DiagramItem, corner: ZoneCorner) {
	const [left, top] = [zone.x, zone.y];
	const [right, bottom] = [left + (zone.w ?? 4), top + (zone.h ?? 4)];
	const [isLeft, isTop] = [corner.endsWith("left"), corner.startsWith("top")];
	return {
		at: [isLeft ? left : right, isTop ? top : bottom] as [number, number],
		across: [isLeft ? right : left, isTop ? bottom : top] as [number, number],
	};
}

/** The zone between a corner that stays put and the point the other is dragged to, at least 1 m a side. */
export function zoneBetween(
	fixed: readonly [number, number],
	x: number,
	y: number,
): Pick<DiagramItem, "x" | "y" | "w" | "h"> {
	const to = clampPoint(x, y);
	const side = (axis: 0 | 1, most: number) => {
		const reach = to[axis] - fixed[axis];
		const size = Math.round(Math.min(most, Math.max(1, Math.abs(reach))) * 10) / 10;
		return { from: reach < 0 ? fixed[axis] - size : fixed[axis], size };
	};
	const across = side(0, COURT_LENGTH);
	const down = side(1, COURT_WIDTH);
	return { x: across.from, y: down.from, w: across.size, h: down.size };
}

/** How close to a player or the ball an arrow has to start to be theirs, in metres. */
const REACH = 1.6;

/**
 * The arrow an item follows: a player its run or dribble, the ball its pass, dribble or shot. With two
 * players close together, an arrow belongs to the nearest one. The last one drawn wins.
 */
export function arrowOf(frame: DiagramFrame, item: DiagramItem): DiagramItem | undefined {
	if (item.kind !== "PLAYER" && item.kind !== "BALL") return undefined;
	const follows = (arrow: DiagramItem) =>
		item.kind === "BALL"
			? arrow.style !== "RUN" && arrow.style !== "LINE"
			: arrow.style === "RUN" || arrow.style === "DRIBBLE";
	const away = (from: DiagramItem, arrow: DiagramItem) =>
		Math.hypot(arrow.x - from.x, arrow.y - from.y);
	const rivals = frame.items.filter((other) => other.kind === item.kind && other !== item);
	return frame.items.findLast(
		(arrow) =>
			arrow.kind === "ARROW" &&
			follows(arrow) &&
			away(item, arrow) < REACH &&
			rivals.every((other) => away(item, arrow) <= away(other, arrow)),
	);
}

/**
 * The step after `frame`: everyone stands where their run ended, the ball sits where the last pass,
 * dribble or shot went, and the arrows are cleared for the next movement. Lines stay, as zones do.
 */
export function nextStep(frame: DiagramFrame): DiagramFrame {
	const items = frame.items
		.filter((item) => item.kind !== "ARROW" || item.style === "LINE")
		.map((item) => {
			const arrow = arrowOf(frame, item);
			return arrow ? { ...item, x: arrow.toX ?? item.x, y: arrow.toY ?? item.y } : item;
		});
	return { view: frame.view, note: null, items };
}

/** Adds a step after `index`, copying where everyone ended, up to the most a move has. */
export function addStep(frames: DiagramFrame[], index: number): DiagramFrame[] {
	if (frames.length >= MAX_FRAMES) return frames;
	const from = frames[index];
	const step = from ? nextStep(from) : emptyFrame();
	return [...frames.slice(0, index + 1), step, ...frames.slice(index + 1)];
}
