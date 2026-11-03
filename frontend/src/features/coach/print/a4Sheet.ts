/** One colour per kind of day, the same as on screen, always on white paper. */
export const INK = "#1a1a1a";
export const SOFT = "#4a4a4a";
export const LINE = "#71717a";
export const RED = "#b30909";
export const DARK_RED = "#8b0000";
export const NAVY = "#22293c";
export const TINT = "#e8e9ed";
export const PALE = "#f5f5f5";
export const WHITE = "#ffffff";

export type SheetFont = "body" | "bold" | "display";

export interface TextStyle {
	readonly font?: SheetFont;
	/** Points. */
	readonly size?: number;
	readonly color?: string;
	readonly align?: "left" | "center" | "right";
	/** Degrees, counter-clockwise. Turned text is centred on x and y. */
	readonly angle?: number;
}

/** What a sheet draws with, in millimetres from the top left of an A4 page. */
export interface A4Sheet {
	readonly width: number;
	readonly height: number;
	readonly margin: number;
	text(value: string, x: number, y: number, style?: TextStyle): void;
	/** Splits text to fit a width, at most [maxLines] lines with an ellipsis when it runs over. */
	lines(value: string, width: number, style?: TextStyle, maxLines?: number): string[];
	textWidth(value: string, style?: TextStyle): number;
	box(
		x: number,
		y: number,
		width: number,
		height: number,
		fill?: string | null,
		stroke?: string,
	): void;
	line(x1: number, y1: number, x2: number, y2: number, color?: string): void;
	/** A circle; with only `stroke`, an outline. Widths in millimetres. */
	circle(
		cx: number,
		cy: number,
		r: number,
		fill?: string | null,
		stroke?: string,
		width?: number,
	): void;
	/** A filled shape through the points. */
	polygon(points: readonly (readonly [number, number])[], fill: string): void;
	/** A line through the points, optionally dashed (mm on, mm off) and closed. */
	polyline(
		points: readonly (readonly [number, number])[],
		color: string,
		width: number,
		dash?: readonly number[],
		closed?: boolean,
	): void;
	/** Draws inside a rectangle only: whatever `draw` paints outside it is cut off. */
	clip(x: number, y: number, width: number, height: number, draw: () => void): void;
	image(data: string, x: number, y: number, width: number, height: number): void;
	/** The club crest, `height` mm tall from (x, y); returns its width, 0 when it couldn't be loaded. */
	crest(x: number, y: number, height: number): number;
	/** The red band on top: team, crest, title and detail. Returns where the sheet goes on. */
	band(team: string, title: string, detail: string): number;
	addPage(): void;
	/** Writes "club, team, season" and the page count on every page. */
	finish(footer: string): void;
	blob(): Blob;
}

/** Line height in millimetres for a size in points. */
export const lineHeight = (size: number) => size * 0.42;

/** Writes wrapped text and says where it ended. */
export function paragraph(
	sheet: A4Sheet,
	value: string,
	x: number,
	y: number,
	width: number,
	style: TextStyle = {},
	maxLines?: number,
): number {
	const size = style.size ?? 10;
	const rows = sheet.lines(value, width, style, maxLines);
	rows.forEach((row, index) => {
		sheet.text(row, x, y + index * lineHeight(size), style);
	});
	return y + rows.length * lineHeight(size);
}

/** Options the coach picks in the export dialog. */
export interface SheetOptions {
	readonly diagrams: boolean;
	readonly handFill: boolean;
	readonly internalNotes: boolean;
}
