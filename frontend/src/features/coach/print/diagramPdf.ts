import type { DiagramFrame } from "@/api/coachMoves";
import { t } from "@/i18n";
import { courtOps, type DrawOp, frameOps, PALETTES, viewBox } from "../playbook/diagramGeometry";
import type { A4Sheet } from "./a4Sheet";
import { NAVY, SOFT } from "./a4Sheet";

/** Points per millimetre, to size text drawn in court metres. */
const PT_PER_MM = 2.835;

/** The height a step takes when drawn `width` mm wide. */
export function diagramHeight(frame: DiagramFrame, width: number): number {
	const box = viewBox(frame.view);
	return (width * box.h) / box.w;
}

/**
 * Draws a step of a move on the sheet, `width` mm wide with its top-left at (x, y), from the same
 * shapes the screen uses, on the pale print court. Returns its height.
 */
export function drawDiagram(
	sheet: A4Sheet,
	frame: DiagramFrame,
	x: number,
	y: number,
	width: number,
): number {
	const box = viewBox(frame.view);
	const scale = width / box.w;
	const height = box.h * scale;
	const at = (mx: number, my: number): [number, number] => [
		x + (mx - box.x) * scale,
		y + (my - box.y) * scale,
	];
	const palette = PALETTES.print;
	// Zones go under the court's lines: a printed zone is solid, and would hide them.
	const [floor, ...lines] = courtOps(palette);
	const items = frameOps(frame, palette);
	const zones = items.filter((op) => op.op === "rect");
	const rest = items.filter((op) => op.op !== "rect");
	sheet.clip(x, y, width, height, () => {
		for (const op of [...(floor ? [floor] : []), ...zones, ...lines, ...rest])
			drawOp(sheet, op, at, scale);
	});
	sheet.box(x, y, width, height, null, "#c9ced8");
	return height;
}

function drawOp(
	sheet: A4Sheet,
	op: DrawOp,
	at: (x: number, y: number) => [number, number],
	scale: number,
) {
	switch (op.op) {
		case "rect": {
			const [rx, ry] = at(op.x, op.y);
			sheet.box(rx, ry, op.w * scale, op.h * scale, op.fill);
			return;
		}
		case "circle": {
			const [cx, cy] = at(op.cx, op.cy);
			sheet.circle(cx, cy, op.r * scale, op.fill, op.stroke, (op.width ?? 0) * scale);
			return;
		}
		case "path":
			sheet.polyline(
				op.points.map(([px, py]) => at(px, py)),
				op.stroke,
				op.width * scale,
				op.dash?.map((d) => d * scale),
				op.closed,
			);
			return;
		case "polygon":
			sheet.polygon(
				op.points.map(([px, py]) => at(px, py)),
				op.fill,
			);
			return;
		case "text": {
			const [tx, ty] = at(op.x, op.y);
			const size = op.size * scale * PT_PER_MM;
			// Text sits from its top; move it up by about half its height to centre it on the point.
			sheet.text(op.text, tx, ty - size * 0.17, {
				font: op.bold ? "bold" : "body",
				size,
				color: op.fill,
				align: "center",
			});
			return;
		}
	}
}

/** The key to the drawings, in one row: who is who and what each line means. Returns its height. */
export function drawLegend(sheet: A4Sheet, x: number, y: number): number {
	const style = { size: 8.5, color: SOFT };
	let cursor = x;
	const disc = (fill: string, label: string) => {
		sheet.circle(cursor + 1.6, y + 1.6, 1.6, fill);
		sheet.text(label, cursor + 4.4, y, style);
		cursor += 4.4 + sheet.textWidth(label, style) + 6;
	};
	const stroke = (label: string, draw: (x0: number) => void) => {
		draw(cursor);
		sheet.text(label, cursor + 9.5, y, style);
		cursor += 9.5 + sheet.textWidth(label, style) + 6;
	};
	const mid = y + 1.6;
	disc("#b30909", t("coach.playbook.sheets.ours"));
	disc("#ff9245", t("coach.playbook.sheets.theirs"));
	stroke(t("coach.moves.editor.tool.PASS"), (x0) =>
		sheet.polyline(
			[
				[x0, mid],
				[x0 + 8, mid],
			],
			NAVY,
			0.4,
		),
	);
	stroke(t("coach.moves.editor.tool.RUN"), (x0) =>
		sheet.polyline(
			[
				[x0, mid],
				[x0 + 8, mid],
			],
			NAVY,
			0.4,
			[1.2, 0.9],
		),
	);
	stroke(t("coach.moves.editor.tool.DRIBBLE"), (x0) =>
		sheet.polyline(
			Array.from({ length: 17 }, (_, i) => [x0 + i * 0.5, mid + Math.sin(i * 0.8) * 0.7] as const),
			NAVY,
			0.4,
		),
	);
	stroke(t("coach.moves.editor.tool.SHOT"), (x0) => {
		sheet.polyline(
			[
				[x0, mid - 0.45],
				[x0 + 8, mid - 0.45],
			],
			NAVY,
			0.3,
		);
		sheet.polyline(
			[
				[x0, mid + 0.45],
				[x0 + 8, mid + 0.45],
			],
			NAVY,
			0.3,
		);
	});
	stroke(t("coach.moves.editor.tool.BLOCK"), (x0) => sheet.box(x0 + 3.4, y - 0.2, 1.2, 3.6, NAVY));
	return 4;
}
