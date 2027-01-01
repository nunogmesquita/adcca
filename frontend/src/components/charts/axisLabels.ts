let context: CanvasRenderingContext2D | null | undefined;

/** How wide a label is in the site's font, in pixels. */
export function textWidth(text: string, fontSize: number): number {
	if (context === undefined) context = document.createElement("canvas").getContext("2d");
	if (!context) return text.length * fontSize * 0.6;
	context.font = `${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
	return context.measureText(text).width;
}

interface AxisLabel {
	/** Where its middle goes. */
	x: number;
	width: number;
}

interface PlacedLabel {
	index: number;
	x: number;
}

/**
 * The labels that fit side by side between 0 and [end], with [gap] between them. They are chosen
 * from the last back, so the most recent one always shows, moved in if it would stick out.
 */
export function fitLabels(labels: readonly AxisLabel[], end: number, gap: number): PlacedLabel[] {
	const placed: PlacedLabel[] = [];
	let free = end;
	for (const [index, { x, width }] of [...labels.entries()].reverse()) {
		const at = index === labels.length - 1 ? Math.min(x, end - width / 2) : x;
		if (at - width / 2 < 0 || at + width / 2 > free) continue;
		placed.unshift({ index, x: at });
		free = at - width / 2 - gap;
	}
	return placed;
}
