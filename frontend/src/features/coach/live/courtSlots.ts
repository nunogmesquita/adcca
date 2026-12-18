import type { PlayerPosition } from "@/utils/playerPosition";
import type { LivePlayer } from "./livePlayers";

/** The two shapes the court is drawn in; any other tactic name is read as 3x1. */
export type Shape = "3x1" | "4x0";

/**
 * Where each of the four outfield places stands, in % of the court, our goal on the left: x runs
 * towards their goal, y across. The order of the places is the order of the players on court.
 */
export const SHAPES: Readonly<Record<Shape, readonly (readonly [number, number])[]>> = {
	// Fixo at the back, two alas, the pivô up front.
	"3x1": [
		[34, 50],
		[50, 18],
		[50, 82],
		[74, 50],
	],
	// The two in the middle sit nearer our goal, the two wide ones higher up.
	"4x0": [
		[40, 36],
		[40, 64],
		[58, 14],
		[58, 86],
	],
};

export const GOALKEEPER_SPOT = [8, 50] as const;

export const shapeOf = (tactic: string | null): Shape => (tactic?.endsWith("4x0") ? "4x0" : "3x1");

const BACK: readonly PlayerPosition[] = ["FIXO", "UNIVERSAL", "ALA", "PIVOT"];
const SIDE: readonly PlayerPosition[] = ["ALA", "UNIVERSAL", "PIVOT", "FIXO"];
const FRONT: readonly PlayerPosition[] = ["PIVOT", "UNIVERSAL", "ALA", "FIXO"];
const WIDE: readonly PlayerPosition[] = ["ALA", "PIVOT", "UNIVERSAL", "FIXO"];

/** For each place of a shape, the positions that suit it, best first. */
const ROLES: Readonly<Record<Shape, readonly (readonly PlayerPosition[])[]>> = {
	"3x1": [BACK, SIDE, SIDE, FRONT],
	"4x0": [BACK, BACK, WIDE, WIDE],
};

/**
 * The outfield players in the order of the shape's places, by the position on their record: a
 * place takes its own position first, then the next best, so a second pivô ends up on a side.
 * Players with no position fill what is left, in the order given.
 */
export function arrangeByPosition<P extends Pick<LivePlayer, "id" | "position">>(
	players: readonly P[],
	shape: Shape,
): P[] {
	const roles = ROLES[shape];
	const places: (P | null)[] = roles.map(() => null);
	const left = [...players];
	const rounds = Math.max(...roles.map((r) => r.length));
	for (let round = 0; round < rounds; round++) {
		roles.forEach((wanted, place) => {
			if (places[place]) return;
			const i = left.findIndex((p) => p.position != null && p.position === wanted[round]);
			if (i >= 0) places[place] = left.splice(i, 1)[0] ?? null;
		});
	}
	const arranged = places.map((p) => p ?? left.shift() ?? null);
	return [...arranged.filter((p): p is P => p !== null), ...left];
}

/** The order of the players on court once two outfield players swap places. */
export function swapPlaces(onCourt: readonly string[], a: string, b: string): string[] {
	return onCourt.map((id) => (id === a ? b : id === b ? a : id));
}
