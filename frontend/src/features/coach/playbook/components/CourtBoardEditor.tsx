import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import type { CourtView, DiagramFrame, DiagramItem } from "@/api/coachMoves";
import { DRAWN_MATERIALS, MAX_FRAMES, MAX_ITEMS } from "@/api/coachMoves";
import { ICONS } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { t } from "@/i18n";
import {
	type ArrowTool,
	addItem,
	clampPoint,
	type DiagramTool,
	isArrowTool,
	isSide,
	moveItems,
	nameTeam,
	newArrow,
	newItem,
	PLAYER_COLOURS,
	recolour,
	removeItems,
	updateItem,
	ZONE_CORNERS,
	type ZoneCorner,
	zoneBetween,
	zoneCorner,
} from "../diagramEdits";
import {
	arrowCurve,
	arrowOps,
	OBJECT_SIZE,
	PALETTES,
	PLAYER_RADIUS,
	viewBox,
} from "../diagramGeometry";
import type { DiagramEditor } from "../useDiagramEditor";
import { CourtDiagram, DrawOps } from "./CourtDiagram";
import { MoveMedia } from "./MoveMedia";
import { MovePlayer } from "./MovePlayer";
import { ColourPicker, TeamNames } from "./PlayerColours";
import { SelectedItemFields } from "./SelectedItemFields";
import { StepStrip } from "./StepStrip";
import { ToolGlyph } from "./ToolGlyph";

const TOOLS: DiagramTool[] = [
	"SELECT",
	"OURS",
	"THEIRS",
	"KEEPER",
	"BALL",
	"PASS",
	"RUN",
	"DRIBBLE",
	"SHOT",
	"LINE",
	"BLOCK",
	"ZONE",
	"TEXT",
];
/** In an exercise the players have a row of their own, with more colours than ours and theirs. */
const PLAYER_TOOLS: DiagramTool[] = ["SELECT", ...PLAYER_COLOURS];
const OTHER_TOOLS = TOOLS.filter((tool) => !PLAYER_TOOLS.includes(tool));
const VIEWS: CourtView[] = ["FULL", "HALF_ATTACK", "HALF_DEFENCE"];
const NUDGE = 0.5;

/** Cmd, Ctrl or Shift held: the press picks one more item instead of starting over. */
const several = (event: PointerEvent) => event.metaKey || event.ctrlKey || event.shiftKey;

/** Which end of an arrow is dragged; only a line has a handle at its start. */
type ArrowEnd = "start" | "end";

type Drag =
	| { kind: "items"; pressed: number; from: [number, number]; origin: DiagramFrame; saved: boolean }
	| { kind: "end"; index: number; end: ArrowEnd; saved: boolean }
	| { kind: "corner"; index: number; fixed: readonly [number, number]; saved: boolean }
	| { kind: "new-arrow"; tool: ArrowTool; from: [number, number]; to: [number, number] };

interface CourtBoardEditorProps {
	readonly editor: DiagramEditor;
	/** Names the files downloaded from here. */
	readonly title?: string;
	readonly onError?: (message: string) => void;
	/** An exercise: a single picture, with training material and players of several colours. */
	readonly exercise?: boolean;
	/** How fast the move plays; an exercise has no speed. */
	readonly speed?: number;
	readonly onSpeed?: (speed: number) => void;
}

/**
 * Draws a move on the court: pick a tool and tap to place a player, the ball, a block, a zone or a
 * text; drag to draw a pass, run, dribble, shot or line. Whatever is there can be dragged with any tool but
 * the arrows, which start on it, or picked and moved with the arrow keys. Each step is one picture; a
 * new step starts where the last one ended.
 */
export function CourtBoardEditor({
	editor,
	title = "",
	onError = () => {},
	exercise = false,
	speed,
	onSpeed,
}: CourtBoardEditorProps) {
	const { frame, selected, selection, tool } = editor;
	const svg = useRef<SVGSVGElement>(null);
	const textField = useRef<HTMLInputElement>(null);
	const [drag, setDrag] = useState<Drag | null>(null);
	// What is playing: any change to the drawing, or to the tool or step, goes back to drawing.
	const now = `${tool}|${editor.current}`;
	const [played, setPlayed] = useState<{ steps: DiagramFrame[]; now: string } | null>(null);
	const playing = played?.steps === editor.steps && played.now === now;

	const toMetres = (event: { clientX: number; clientY: number }): [number, number] => {
		// Older engines (and jsdom) have no getScreenCTM; the court's origin is a safe answer there.
		const node = svg.current;
		const matrix = typeof node?.getScreenCTM === "function" ? node.getScreenCTM()?.inverse() : null;
		if (!matrix) return [0, 0];
		const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
		return [point.x, point.y];
	};

	const onCourtDown = (event: PointerEvent<SVGSVGElement>) => {
		if (event.button !== 0) return;
		svg.current?.focus({ preventScroll: true });
		const at = toMetres(event);
		// The strip with the names is not court.
		const { y, h } = viewBox(frame.view);
		if (at[1] > y + h) return;
		if (isArrowTool(tool)) {
			event.currentTarget.setPointerCapture?.(event.pointerId);
			setDrag({ kind: "new-arrow", tool, from: at, to: at });
			return;
		}
		const item = newItem(frame, tool, ...at);
		if (item) {
			if (frame.items.length >= MAX_ITEMS) return;
			event.currentTarget.setPointerCapture?.(event.pointerId);
			editor.edit((f) => addItem(f, item));
			editor.setSelected(frame.items.length);
			// Still held: it follows the finger until let go, as part of the same change.
			setDrag({
				kind: "items",
				pressed: frame.items.length,
				from: at,
				origin: addItem(frame, item),
				saved: true,
			});
			return;
		}
		if (!several(event)) editor.setSelected(null);
	};

	const onCornerDown = (event: PointerEvent, index: number, corner: ZoneCorner) => {
		const zone = frame.items[index];
		if (!zone || event.button !== 0) return;
		event.stopPropagation();
		svg.current?.setPointerCapture?.(event.pointerId);
		setDrag({ kind: "corner", index, fixed: zoneCorner(zone, corner).across, saved: false });
	};

	const onItemDown = (event: PointerEvent, index: number, end?: ArrowEnd) => {
		const item = frame.items[index];
		if (!item || event.button !== 0 || isArrowTool(tool)) return;
		// A zone is ground to place things on, unless it is the one being moved.
		if (item.kind === "ZONE" && tool !== "SELECT" && !selection.includes(index)) return;
		event.stopPropagation();
		// The keyboard is then for the picked item: arrows, Delete, or its letters.
		svg.current?.focus({ preventScroll: true });
		svg.current?.setPointerCapture?.(event.pointerId);
		if (several(event)) {
			editor.toggleSelected(index);
			return;
		}
		// Pressing one of several picked items moves them all together.
		if (!selection.includes(index)) editor.setSelected(index);
		setDrag(
			end
				? { kind: "end", index, end, saved: false }
				: { kind: "items", pressed: index, from: toMetres(event), origin: frame, saved: false },
		);
	};

	const onMove = (event: PointerEvent<SVGSVGElement>) => {
		if (!drag) return;
		const at = toMetres(event);
		if (drag.kind === "new-arrow") {
			setDrag({ ...drag, to: at });
			return;
		}
		// The first movement is what can be undone; a tap that only picks changes nothing.
		if (!drag.saved) {
			editor.checkpoint();
			setDrag({ ...drag, saved: true });
		}
		if (drag.kind === "end") {
			const [x, y] = clampPoint(...at);
			const patch = drag.end === "start" ? { x, y } : { toX: x, toY: y };
			editor.replace((f) => updateItem(f, drag.index, patch));
			return;
		}
		if (drag.kind === "corner") {
			editor.replace((f) => updateItem(f, drag.index, zoneBetween(drag.fixed, ...at)));
			return;
		}
		// Always from where it was picked up: adding up small movements would lose them to rounding.
		const { origin, from } = drag;
		editor.replace(() => moveItems(origin, selection, at[0] - from[0], at[1] - from[1]));
	};

	const onUp = () => {
		if (drag?.kind === "new-arrow") {
			const long = Math.hypot(drag.to[0] - drag.from[0], drag.to[1] - drag.from[1]) > 1;
			if (long) {
				editor.edit((f) => addItem(f, newArrow(drag.tool, drag.from, drag.to)));
				// Back to the cursor, so what was just drawn can be moved.
				editor.setTool("SELECT");
				editor.setSelected(frame.items.length);
			}
		}
		// A tap on one of several picked items leaves only that one picked.
		if (drag?.kind === "items" && !drag.saved) editor.setSelected(drag.pressed);
		setDrag(null);
	};

	const removePicked = () => {
		if (selection.length === 0) return;
		editor.edit((f) => removeItems(f, selection));
		editor.setSelected(null);
	};

	const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
		if (selection.length === 0) return;
		// Writing with a player or a text picked replaces its letters. The field takes the key itself,
		// so accents made of two keys work as in any other field.
		const writes = (event.key.length === 1 && event.key !== " ") || event.key === "Dead";
		if (writes && !event.metaKey && !event.ctrlKey && textField.current) {
			textField.current.focus();
			textField.current.select();
			return;
		}
		const moves: Record<string, [number, number]> = {
			ArrowLeft: [-NUDGE, 0],
			ArrowRight: [NUDGE, 0],
			ArrowUp: [0, -NUDGE],
			ArrowDown: [0, NUDGE],
		};
		const by = moves[event.key];
		if (by) {
			event.preventDefault();
			editor.edit((f) => moveItems(f, selection, ...by));
		} else if (event.key === "Delete" || event.key === "Backspace") {
			event.preventDefault();
			removePicked();
		} else if (event.key === "Escape") {
			editor.setSelected(null);
		}
	};

	/** What a tool is called: in an exercise a colour, or who the coach says its players are. */
	const colourName = (option: DiagramTool) => {
		if (!exercise || !isSide(option)) return t(`coach.moves.editor.tool.${option}`);
		return frame.teamNames?.[option]?.trim() || t(`coach.moves.editor.colours.${option}`);
	};
	const colours = exercise ? (
		<ColourPicker
			frame={frame}
			selection={selection}
			onPick={(colour) => editor.edit((f) => recolour(f, selection, colour))}
		/>
	) : undefined;
	const pickedPlayers = selection.some((index) => frame.items[index]?.kind === "PLAYER");

	const hint =
		tool === "SELECT" || tool === "LINE" || tool === "ZONE"
			? tool
			: isArrowTool(tool)
				? "ARROW"
				: "PLACE";
	const preview = drag?.kind === "new-arrow" ? newArrow(drag.tool, drag.from, drag.to) : null;
	// Zones under everything and arrows under the players, as they are painted, so what shows is what is picked.
	const layer = (item: DiagramItem) =>
		item.kind === "ZONE" ? 0 : item.kind === "OBJECT" ? 1 : item.kind === "ARROW" ? 2 : 3;
	const handles = frame.items
		.map((item, index) => ({ item, index }))
		.sort((a, b) => layer(a.item) - layer(b.item));
	const selectedItem = selected != null ? frame.items[selected] : undefined;

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-col gap-3">
				{exercise ? (
					<Toolbar
						label={t("coach.moves.editor.players")}
						tools={PLAYER_TOOLS}
						columns="sm:grid-cols-7"
						tool={tool}
						nameOf={colourName}
						onPick={editor.setTool}
					/>
				) : null}
				<Toolbar
					label={t("coach.moves.editor.tools")}
					tools={exercise ? OTHER_TOOLS : TOOLS}
					columns={exercise ? "sm:grid-cols-9" : "sm:grid-cols-7 2xl:grid-cols-13"}
					tool={tool}
					onPick={editor.setTool}
				/>
				{exercise ? (
					<Toolbar
						label={t("coach.moves.editor.material")}
						tools={DRAWN_MATERIALS}
						columns="sm:grid-cols-6 2xl:grid-cols-9"
						tool={tool}
						onPick={editor.setTool}
					/>
				) : null}

				<div className="min-w-0">
					<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
						<SegmentedControl
							legend={t("coach.moves.editor.view")}
							name="board-view"
							options={VIEWS.map((view) => ({
								value: view,
								label: t(`coach.moves.editor.views.${view}`),
							}))}
							value={frame.view}
							onChange={editor.setView}
							fill={false}
						/>
						<div className="flex flex-wrap gap-1">
							<MoveMedia
								title={title}
								frames={editor.steps}
								frame={frame}
								playing={playing}
								onPlay={(play) => setPlayed(play ? { steps: editor.steps, now } : null)}
								onError={onError}
								speed={speed}
								onSpeed={onSpeed}
							/>
							<IconButton
								icon={ICONS.undo}
								label={t("coach.moves.editor.undo")}
								size="md"
								bordered
								className="bg-surface"
								disabled={!editor.canUndo}
								onClick={editor.undo}
							/>
							<IconButton
								icon={ICONS.redo}
								label={t("coach.moves.editor.redo")}
								size="md"
								bordered
								className="bg-surface"
								disabled={!editor.canRedo}
								onClick={editor.redo}
							/>
							<IconButton
								icon={ICONS.delete}
								label={t("coach.moves.editor.remove")}
								tone="danger"
								size="md"
								bordered
								className="bg-surface"
								disabled={selection.length === 0}
								onClick={removePicked}
							/>
							<IconButton
								icon={ICONS.clear}
								label={t("coach.moves.editor.clear")}
								tone="danger"
								size="md"
								bordered
								className="bg-surface"
								disabled={frame.items.length === 0}
								onClick={() => {
									editor.edit((f) => ({ ...f, items: [] }));
									editor.setSelected(null);
								}}
							/>
						</div>
					</div>

					{playing ? (
						<MovePlayer frames={editor.steps} speed={speed} />
					) : (
						<>
							<CourtDiagram
								frame={frame}
								svgRef={svg}
								label={t("coach.moves.editor.court", { step: editor.current + 1 })}
								svgProps={{
									role: "application",
									focusable: "true",
									tabIndex: 0,
									onPointerDown: onCourtDown,
									onPointerMove: onMove,
									onPointerUp: onUp,
									onPointerCancel: onUp,
									onKeyDown: onKey,
								}}
								className={`touch-none rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-secondary ${
									tool === "SELECT" ? "cursor-default" : "cursor-crosshair"
								}`}
							>
								<rect x={-3} y={-3} width={46} height={26} fill="transparent" pointerEvents="all" />
								{handles.map(({ item, index }) => (
									<ItemHandle
										key={index}
										item={item}
										active={selection.includes(index)}
										movable={!isArrowTool(tool)}
										onDown={(event, end) => onItemDown(event, index, end)}
									/>
								))}
								{selectedItem?.kind === "ZONE" && selected != null && !isArrowTool(tool)
									? ZONE_CORNERS.map((corner) => {
											const [cx, cy] = zoneCorner(selectedItem, corner).at;
											return (
												<circle
													key={corner}
													data-corner={corner}
													cx={cx}
													cy={cy}
													r={0.6}
													fill="#ff9245"
													stroke="#22293c"
													strokeWidth={0.1}
													className={
														corner === "top-left" || corner === "bottom-right"
															? "cursor-nwse-resize"
															: "cursor-nesw-resize"
													}
													onPointerDown={(event) => onCornerDown(event, selected, corner)}
												/>
											);
										})
									: null}
								{preview ? <DrawOps ops={arrowOps(preview, PALETTES.screen.ink)} /> : null}
							</CourtDiagram>
							<p className="mt-2 text-sm text-on-surface-variant">
								{t(`coach.moves.editor.toolHint.${hint}`)}
								{frame.items.length >= MAX_ITEMS ? ` ${t("coach.moves.editor.full")}` : ""}
							</p>
						</>
					)}
				</div>
			</div>

			{selectedItem && selected != null && !playing ? (
				<SelectedItemFields
					item={selectedItem}
					textRef={textField}
					colours={colours}
					onChange={(patch) =>
						editor.edit((f) => ({
							...f,
							items: f.items.map((item, i) => (i === selected ? { ...item, ...patch } : item)),
						}))
					}
				/>
			) : null}

			{exercise && selection.length > 1 && pickedPlayers && !playing ? (
				<div className="rounded-lg border border-outline-variant bg-surface p-4">{colours}</div>
			) : null}

			{exercise && !playing ? (
				<TeamNames
					frame={frame}
					onChange={(side, name) => editor.edit((f) => nameTeam(f, side, name))}
				/>
			) : null}

			{exercise ? null : <StepStrip editor={editor} max={MAX_FRAMES} />}
		</div>
	);
}

/** A row of drawing tools, each with its picture and name. */
function Toolbar({
	label,
	tools,
	columns,
	tool,
	nameOf = (option) => t(`coach.moves.editor.tool.${option}`),
	onPick,
}: {
	readonly label: string;
	readonly tools: readonly DiagramTool[];
	/** How many fit in one row from a tablet up. */
	readonly columns: string;
	readonly tool: DiagramTool;
	readonly nameOf?: (tool: DiagramTool) => string;
	readonly onPick: (tool: DiagramTool) => void;
}) {
	return (
		<div
			role="toolbar"
			aria-label={label}
			className={`grid grid-cols-4 gap-1 rounded-lg bg-navy-panel p-1.5 ${columns}`}
		>
			{tools.map((option) => (
				<button
					key={option}
					type="button"
					aria-pressed={option === tool}
					onClick={() => onPick(option)}
					className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-xs font-semibold ${
						option === tool ? "bg-white text-navy" : "text-white/80 hover:bg-navy-light"
					}`}
				>
					<ToolGlyph tool={option} />
					<span className="max-w-full truncate">{nameOf(option)}</span>
				</button>
			))}
		</div>
	);
}

/** An invisible, larger target over an item, and a ring when it is picked; arrows get a handle at their end, lines at both. */
function ItemHandle({
	item,
	active,
	movable,
	onDown,
}: {
	readonly item: DiagramItem;
	readonly active: boolean;
	/** False while an arrow is in hand: pressing an item then starts the arrow on it. */
	readonly movable: boolean;
	readonly onDown: (event: PointerEvent, end?: ArrowEnd) => void;
}) {
	const className = movable ? "cursor-move" : undefined;
	const ring = {
		fill: "transparent",
		stroke: active ? "#ff9245" : "transparent",
		strokeWidth: 0.15,
		strokeDasharray: "0.5 0.35",
		className,
		onPointerDown: (e: PointerEvent) => onDown(e),
	};
	switch (item.kind) {
		case "ARROW":
			return (
				<g className={className}>
					<polyline
						points={arrowCurve(item)
							.map(([x, y]) => `${x},${y}`)
							.join(" ")}
						fill="none"
						pointerEvents="stroke"
						stroke={active ? "rgba(255,146,69,0.35)" : "transparent"}
						strokeWidth={1.2}
						strokeLinecap="round"
						onPointerDown={(e) => onDown(e)}
					/>
					{active
						? (item.style === "LINE" ? (["start", "end"] as const) : (["end"] as const)).map(
								(end) => (
									<circle
										key={end}
										data-end={end}
										cx={end === "start" ? item.x : (item.toX ?? item.x)}
										cy={end === "start" ? item.y : (item.toY ?? item.y)}
										r={0.7}
										fill="#ff9245"
										stroke="#22293c"
										strokeWidth={0.1}
										onPointerDown={(e) => onDown(e, end)}
									/>
								),
							)
						: null}
				</g>
			);
		case "ZONE":
			return <rect x={item.x} y={item.y} width={item.w ?? 4} height={item.h ?? 4} {...ring} />;
		case "OBJECT": {
			const [w, h] = OBJECT_SIZE[item.material ?? "CONES"].map((side) => side + 0.5) as [
				number,
				number,
			];
			return (
				<rect
					x={item.x - w / 2}
					y={item.y - h / 2}
					width={w}
					height={h}
					transform={`rotate(${item.angle ?? 0} ${item.x} ${item.y})`}
					{...ring}
				/>
			);
		}
		case "TEXT": {
			const width = Math.max(2, (item.text ?? "").length * 0.55);
			return <rect x={item.x - width / 2} y={item.y - 0.8} width={width} height={1.6} {...ring} />;
		}
		default:
			return <circle cx={item.x} cy={item.y} r={PLAYER_RADIUS + 0.45} {...ring} />;
	}
}
