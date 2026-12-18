import type { LiveEvent } from "./liveGame";
import type { NewLine } from "./useLiveGame";

/** Who goes off and who comes on in their place. */
export type Change = readonly [outId: string, inId: string];

/** Pairs who leaves with who enters, in the order each was tapped. */
export const pairUp = (outs: readonly string[], ins: readonly string[]): Change[] =>
	outs.flatMap((out, i) => {
		const enters = ins[i];
		return enters ? [[out, enters] as const] : [];
	});

/**
 * Who is in goal after the changes: the same keeper if they stay, the one who takes their place in a
 * single change, and undecided (null) when the keeper leaves in a change of several.
 */
export function keeperAfter(changes: readonly Change[], keeper: string | null): string | null {
	const leaving = changes.find(([out]) => out === keeper);
	if (!leaving) return keeper;
	return changes.length === 1 ? leaving[1] : null;
}

/** The substitutions, the keeper's replacement marked as in goal. */
export const substitutionLines = (changes: readonly Change[], keeper: string | null): NewLine[] =>
	changes.map(([out, enters]) => ({
		type: "SUBSTITUTION",
		athleteId: out,
		athleteInId: enters,
		details: enters === keeper ? { goalkeeper: true } : null,
	}));

/**
 * Before kickoff nobody has played: a change rewrites the starters instead of logging a substitution,
 * so no minutes or stints come of it. Returns only the starter lines that change.
 */
export function startersAfter(
	events: readonly LiveEvent[],
	changes: readonly Change[],
	keeper: string | null,
): LiveEvent[] {
	const replaced = new Map(changes);
	return events.flatMap((e) => {
		if (e.type !== "STARTER" || !e.athleteId) return [];
		const id = replaced.get(e.athleteId) ?? e.athleteId;
		const inGoal = id === keeper;
		if (id === e.athleteId && Boolean(e.details?.goalkeeper) === inGoal) return [];
		return [{ ...e, athleteId: id, details: inGoal ? { goalkeeper: true } : null }];
	});
}
