/** How many players a numerical relation adds up to: GR+3x2+GR is 7, 3x3 is 6, 2x2+1J is 5. */
export function playersInRelation(relation: string): number | null {
	const text = relation.trim().toUpperCase();
	if (text === "") return null;
	let total = 0;
	for (const part of text.split("+")) {
		const piece = part.trim();
		if (piece === "GR") total += 1;
		else if (/^\d+J$/.test(piece)) total += Number.parseInt(piece, 10);
		else if (/^\d+X\d+$/.test(piece)) {
			total += piece.split("X").reduce((sum, side) => sum + Number(side), 0);
		} else return null;
	}
	return total;
}

/** The bigger side of a numerical relation: 4 for GR+4x3+GR, 0 when there is none to read. */
export function largestSide(relation: string): number {
	const sides = relation.toUpperCase().match(/\d+X\d+/g) ?? [];
	return Math.max(0, ...sides.flatMap((piece) => piece.split("X").map(Number)));
}

/** Square metres per player, or null when something is missing. */
export function areaPerPlayer(length: number | null, width: number | null, players: number | null) {
	if (!length || !width || !players) return null;
	return Math.round((length * width) / players);
}

/** Work to rest as a coach reads it: 4 min of work and 90 s of rest is 2,7:1. */
export function workRest(durationMinutes: number | null, restSeconds: number | null) {
	if (!durationMinutes || !restSeconds) return null;
	const ratio = (durationMinutes * 60) / restSeconds;
	return `${ratio.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}:1`;
}
