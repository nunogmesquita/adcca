import type { DiagramFrame } from "@/api/coachMoves";
import {
	courtOps,
	type DrawOp,
	frameBox,
	frameOps,
	legendOps,
	PALETTES,
	type Point,
} from "./diagramGeometry";

const PNG_WIDTH = 1600;

/** A step as a PNG, as it shows on screen. */
export async function pictureOf(frame: DiagramFrame): Promise<Blob> {
	const { canvas, context } = court(frame, PNG_WIDTH);
	paint(context, frame, PNG_WIDTH);
	return new Promise((resolve, reject) =>
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"),
	);
}

/** A canvas the shape of the step's view, `width` pixels wide. */
export function court(frame: DiagramFrame, width: number) {
	const box = frameBox(frame);
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = Math.round((width * box.h) / box.w);
	const context = canvas.getContext("2d");
	if (!context) throw new Error("no canvas");
	return { canvas, context };
}

/** Paints a step over the whole canvas, from the same shapes the screen and the printed page use. */
export function paint(context: CanvasRenderingContext2D, frame: DiagramFrame, width: number) {
	const palette = PALETTES.screen;
	const box = frameBox(frame);
	const scale = width / box.w;
	const at = ([x, y]: Point): Point => [(x - box.x) * scale, (y - box.y) * scale];
	const family = getComputedStyle(document.documentElement).getPropertyValue("--font-body");
	const ops = [...courtOps(palette), ...frameOps(frame, palette), ...legendOps(frame, palette)];
	for (const op of ops) {
		context.globalAlpha = "alpha" in op ? (op.alpha ?? 1) : 1;
		paintOp(context, op, at, scale, family || "sans-serif");
	}
	context.globalAlpha = 1;
}

function paintOp(
	context: CanvasRenderingContext2D,
	op: DrawOp,
	at: (point: Point) => Point,
	scale: number,
	family: string,
) {
	switch (op.op) {
		case "rect":
			context.fillStyle = op.fill;
			context.fillRect(...at([op.x, op.y]), op.w * scale, op.h * scale);
			return;
		case "circle":
			context.beginPath();
			context.arc(...at([op.cx, op.cy]), op.r * scale, 0, 2 * Math.PI);
			context.fillStyle = op.fill;
			context.fill();
			if (op.stroke) stroke(context, op.stroke, (op.width ?? 0) * scale);
			return;
		case "path":
			trace(context, op.points.map(at), op.closed);
			context.lineCap = op.dash ? "butt" : "round";
			context.lineJoin = "round";
			context.setLineDash(op.dash?.map((d) => d * scale) ?? []);
			stroke(context, op.stroke, op.width * scale);
			context.setLineDash([]);
			return;
		case "polygon":
			trace(context, op.points.map(at), true);
			context.fillStyle = op.fill;
			context.fill();
			return;
		case "text":
			context.font = `${op.bold ? 700 : 500} ${op.size * scale}px ${family}`;
			context.textAlign = op.start ? "left" : "center";
			context.textBaseline = "middle";
			context.fillStyle = op.fill;
			context.fillText(op.text, ...at([op.x, op.y]));
	}
}

function trace(context: CanvasRenderingContext2D, points: Point[], closed?: boolean) {
	context.beginPath();
	for (const point of points) context.lineTo(...point);
	if (closed) context.closePath();
}

function stroke(context: CanvasRenderingContext2D, colour: string, width: number) {
	context.strokeStyle = colour;
	context.lineWidth = width;
	context.stroke();
}
