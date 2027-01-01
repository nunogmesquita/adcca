export interface Point {
	x: number;
	y: number;
}

const at = (x: number, y: number) => `${Number(x.toFixed(3))},${Number(y.toFixed(3))}`;

/** Straight from one point to the next. */
export function straightPath(points: readonly Point[]): string {
	return points.map(({ x, y }, i) => `${i === 0 ? "M" : "L"}${at(x, y)}`).join("");
}

/**
 * A smooth line through evenly spaced points that never goes above or below the ones it joins, so
 * a total that only grows is never drawn falling (Steffen's monotone curve).
 */
export function smoothPath(points: readonly Point[]): string {
	const rises = points.slice(1).map((point, i) => {
		const from = points[i] as Point;
		return (point.y - from.y) / (point.x - from.x);
	});
	// How steep the line is at each point: level at a peak or a dip, and set by its neighbour at an end.
	const inner = rises.slice(1).map((after, i) => {
		const before = rises[i] as number;
		if (before * after <= 0) return 0;
		const gentlest = Math.min(Math.abs(before), Math.abs(after), Math.abs(before + after) / 4);
		return 2 * Math.sign(after) * gentlest;
	});
	const atEnd = (rise = 0, neighbour = rise) => (3 * rise - neighbour) / 2;
	const slopes = [atEnd(rises[0], inner[0]), ...inner, atEnd(rises.at(-1), inner.at(-1))];
	return points
		.map(({ x, y }, i) => {
			const from = points[i - 1];
			if (!from) return `M${at(x, y)}`;
			const third = (x - from.x) / 3;
			const leaving = at(from.x + third, from.y + third * (slopes[i - 1] ?? 0));
			const arriving = at(x - third, y - third * (slopes[i] ?? 0));
			return `C${leaving},${arriving},${at(x, y)}`;
		})
		.join("");
}
