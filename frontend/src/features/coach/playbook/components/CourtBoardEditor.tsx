import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";
import type { CourtView, DiagramItem } from "@/api/coachMoves";
import { MAX_FRAMES } from "@/api/coachMoves";
import { t } from "@/i18n";
import {
	type ArrowTool,
	addItem,
	clampPoint,
	type DiagramTool,
	isArrowTool,
	moveItem,
	newArrow,
	newItem,
	removeItem,
} from "../diagramEdits";
import { arrowOps, PALETTES, PLAYER_RADIUS } from "../diagramGeometry";
import type { DiagramEditor } from "../useDiagramEditor";
import { CourtDiagram, DrawOps } from "./CourtDiagram";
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
	"BLOCK",
	"ZONE",
	"TEXT",
];
const VIEWS: CourtView[] = ["FULL", "HALF_ATTACK", "HALF_DEFENCE"];
const NUDGE = 0.5;

type Drag =
	| { kind: "item"; index: number; last: [number, number] }
	| { kind: "end"; index: number }
	| { kind: "new-arrow"; tool: ArrowTool; from: [number, number]; to: [number, number] };

interface CourtBoardEditorProps {
	readonly editor: DiagramEditor;
}

/**
 * Draws a move on the court: pick a tool and tap to place a player, the ball, a block, a zone or a
 * text; drag to draw a pass, run, dribble or shot. With "Mover", drag anything, or pick it and use the
 * arrow keys. Each step is one picture; a new step starts where the last one ended.
 */
export function CourtBoardEditor({ editor }: CourtBoardEditorProps) {
	const { frame, selected, tool } = editor;
	const svg = useRef<SVGSVGElement>(null);
	const [drag, setDrag] = useState<Drag | null>(null);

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
		const at = toMetres(event);
		if (isArrowTool(tool)) {
			event.currentTarget.setPointerCapture(event.pointerId);
			setDrag({ kind: "new-arrow", tool, from: at, to: at });
			return;
		}
		const item = newItem(frame, tool, ...at);
		if (item) {
			editor.edit((f) => addItem(f, item));
			editor.setSelected(frame.items.length);
			return;
		}
		editor.setSelected(null);
	};

	const onItemDown = (event: PointerEvent, index: number, end = false) => {
		if (tool !== "SELECT" || event.button !== 0) return;
		event.stopPropagation();
		svg.current?.setPointerCapture(event.pointerId);
		editor.setSelected(index);
		editor.checkpoint();
		setDrag(end ? { kind: "end", index } : { kind: "item", index, last: toMetres(event) });
	};

	const onMove = (event: PointerEvent<SVGSVGElement>) => {
		if (!drag) return;
		const at = toMetres(event);
		if (drag.kind === "new-arrow") {
			setDrag({ ...drag, to: at });
		} else if (drag.kind === "end") {
			const [toX, toY] = clampPoint(...at);
			editor.replace((f) => ({
				...f,
				items: f.items.map((item, i) => (i === drag.index ? { ...item, toX, toY } : item)),
			}));
		} else {
			const [dx, dy] = [at[0] - drag.last[0], at[1] - drag.last[1]];
			editor.replace((f) => moveItem(f, drag.index, dx, dy));
			setDrag({ ...drag, last: at });
		}
	};

	const onUp = () => {
		if (drag?.kind === "new-arrow") {
			const long = Math.hypot(drag.to[0] - drag.from[0], drag.to[1] - drag.from[1]) > 1;
			if (long) {
				editor.edit((f) => addItem(f, newArrow(drag.tool, drag.from, drag.to)));
				editor.setSelected(frame.items.length);
			}
		}
		setDrag(null);
	};

	const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
		if (selected == null) return;
		const moves: Record<string, [number, number]> = {
			ArrowLeft: [-NUDGE, 0],
			ArrowRight: [NUDGE, 0],
			ArrowUp: [0, -NUDGE],
			ArrowDown: [0, NUDGE],
		};
		const by = moves[event.key];
		if (by) {
			event.preventDefault();
			editor.edit((f) => moveItem(f, selected, ...by));
		} else if (event.key === "Delete" || event.key === "Backspace") {
			event.preventDefault();
			editor.edit((f) => removeItem(f, selected));
			editor.setSelected(null);
		} else if (event.key === "Escape") {
			editor.setSelected(null);
		}
	};

	const hint = tool === "SELECT" ? "SELECT" : isArrowTool(tool) ? "ARROW" : "PLACE";
	const preview = drag?.kind === "new-arrow" ? newArrow(drag.tool, drag.from, drag.to) : null;
	const selectedItem = selected != null ? frame.items[selected] : undefined;

	return (
		<div className="flex flex-col gap-4">
			<p className="text-sm text-on-surface-variant md:hidden">
				{t("coach.moves.editor.toolHint.PLACE")}
			</p>
			<div className="flex flex-col gap-4 md:flex-row">
				<div
					role="toolbar"
					aria-label={t("coach.moves.editor.tools")}
					className="hidden shrink-0 grid-cols-2 gap-1 rounded-lg bg-navy-panel p-2 md:grid md:w-48"
				>
					{TOOLS.map((option) => {
						const on = option === tool;
						return (
							<button
								key={option}
								type="button"
								aria-pressed={on}
								onClick={() => editor.setTool(option)}
								className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-md px-1 text-xs font-semibold ${
									on ? "bg-primary text-white" : "text-white/80 hover:bg-navy-light"
								}`}
							>
								<ToolGlyph tool={option} />
								{t(`coach.moves.editor.tool.${option}`)}
							</button>
						);
					})}
				</div>

				<div className="min-w-0 flex-1">
					<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
						<fieldset className="inline-flex rounded-lg bg-surface-container-high p-1">
							<legend className="sr-only">{t("coach.moves.editor.view")}</legend>
							{VIEWS.map((view) => (
								<button
									key={view}
									type="button"
									aria-pressed={frame.view === view}
									onClick={() => editor.setView(view)}
									className={`min-h-10 pointer-coarse:min-h-11 rounded-md px-3 text-sm ${
										frame.view === view
											? "bg-surface font-semibold text-on-surface"
											: "text-on-surface-variant"
									}`}
								>
									{t(`coach.moves.editor.views.${view}`)}
								</button>
							))}
						</fieldset>
						<div className="flex gap-1">
							<IconButton
								label={t("coach.moves.editor.undo")}
								disabled={!editor.canUndo}
								onClick={editor.undo}
							>
								<path d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" />
							</IconButton>
							<IconButton
								label={t("coach.moves.editor.redo")}
								disabled={!editor.canRedo}
								onClick={editor.redo}
							>
								<path d="M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3" />
							</IconButton>
							<IconButton
								label={t("coach.moves.editor.remove")}
								disabled={selected == null}
								onClick={() => {
									if (selected == null) return;
									editor.edit((f) => removeItem(f, selected));
									editor.setSelected(null);
								}}
							>
								<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
							</IconButton>
						</div>
					</div>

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
						{frame.items.map((item, index) => (
							<ItemHandle
								// biome-ignore lint/suspicious/noArrayIndexKey: items have no id; the index is their identity in a step
								key={index}
								item={item}
								active={index === selected}
								onDown={(event, end) => onItemDown(event, index, end)}
							/>
						))}
						{preview ? <DrawOps ops={arrowOps(preview, PALETTES.screen.ink)} /> : null}
					</CourtDiagram>
					<p className="mt-2 text-sm text-on-surface-variant">
						{t(`coach.moves.editor.toolHint.${hint}`)}
						{frame.items.length >= 40 ? ` ${t("coach.moves.editor.full")}` : ""}
					</p>
				</div>
			</div>

			{selectedItem && selected != null ? (
				<SelectedItemFields
					item={selectedItem}
					onChange={(patch) =>
						editor.edit((f) => ({
							...f,
							items: f.items.map((item, i) => (i === selected ? { ...item, ...patch } : item)),
						}))
					}
				/>
			) : null}

			<StepStrip editor={editor} max={MAX_FRAMES} />
		</div>
	);
}

/** An invisible, larger target over an item, and a ring when it is picked; arrows get a handle at their end. */
function ItemHandle({
	item,
	active,
	onDown,
}: {
	readonly item: DiagramItem;
	readonly active: boolean;
	readonly onDown: (event: PointerEvent, end?: boolean) => void;
}) {
	const ring = active ? "#ff9245" : "transparent";
	if (item.kind === "ARROW") {
		const toX = item.toX ?? item.x;
		const toY = item.toY ?? item.y;
		return (
			<g>
				<line
					x1={item.x}
					y1={item.y}
					x2={toX}
					y2={toY}
					stroke={active ? "rgba(255,146,69,0.35)" : "transparent"}
					strokeWidth={1.2}
					strokeLinecap="round"
					onPointerDown={(e) => onDown(e)}
				/>
				{active ? (
					<circle
						cx={toX}
						cy={toY}
						r={0.7}
						fill="#ff9245"
						stroke="#22293c"
						strokeWidth={0.1}
						onPointerDown={(e) => onDown(e, true)}
					/>
				) : null}
			</g>
		);
	}
	if (item.kind === "ZONE") {
		return (
			<rect
				x={item.x}
				y={item.y}
				width={item.w ?? 4}
				height={item.h ?? 4}
				fill="transparent"
				stroke={ring}
				strokeWidth={0.15}
				strokeDasharray="0.5 0.35"
				onPointerDown={(e) => onDown(e)}
			/>
		);
	}
	return (
		<circle
			cx={item.x}
			cy={item.y}
			r={PLAYER_RADIUS + 0.45}
			fill="transparent"
			stroke={ring}
			strokeWidth={0.15}
			strokeDasharray="0.5 0.35"
			onPointerDown={(e) => onDown(e)}
		/>
	);
}

function IconButton({
	label,
	disabled,
	onClick,
	children,
}: {
	readonly label: string;
	readonly disabled?: boolean;
	readonly onClick: () => void;
	readonly children: ReactNode;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			disabled={disabled}
			onClick={onClick}
			className="inline-flex size-11 items-center justify-center rounded-lg border border-outline bg-surface text-on-surface disabled:opacity-40"
		>
			<svg
				viewBox="0 0 24 24"
				width="18"
				height="18"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				aria-hidden="true"
			>
				{children}
			</svg>
		</button>
	);
}
