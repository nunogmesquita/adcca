import type { ActivityResponse } from "@/api/client";
import { byPt } from "@/utils/portugueseOrder";

export interface FeeRow {
	sports: string[];
	total: number;
}

/**
 * Derives the "Taxa de inscrição" rows shown on the public schedules page,
 * always computed from the full (unfiltered) activity set.
 *
 * Per sport: combine insuranceFee + annualEnrollmentFee for each activity
 * that has at least one of the two fees configured (activities with both
 * fields null are treated as "not yet configured" and excluded from the
 * vote, so they can't dilute a level that does have a fee set). Among the
 * configured activities, pick the most common combined total (ties broken
 * by the highest total). Sports whose total is 0 (no activity configured,
 * or the most common configured total happens to be 0) are omitted.
 * Sports sharing an identical total (normalized numerically) are grouped
 * into a single row, sorted by their first sport name (pt locale). Sports
 * within a row are also sorted.
 */
export function computeFeeRows(activities: ActivityResponse[]): FeeRow[] {
	const totalsBySport = new Map<string, number>();

	const bySport = new Map<string, ActivityResponse[]>();
	for (const activity of activities) {
		const list = bySport.get(activity.sport) ?? [];
		list.push(activity);
		bySport.set(activity.sport, list);
	}

	for (const [sport, sportActivities] of bySport) {
		const configuredTotals = sportActivities
			.filter((a) => a.insuranceFee !== null || a.annualEnrollmentFee !== null)
			.map((a) => (a.insuranceFee ?? 0) + (a.annualEnrollmentFee ?? 0));
		totalsBySport.set(sport, mostCommonTotal(configuredTotals));
	}

	const rowsByTotal = new Map<number, string[]>();
	for (const [sport, total] of totalsBySport) {
		if (total <= 0) continue;
		// Normalize to avoid floating point grouping mismatches (e.g. 30 vs 30.0)
		const normalized = Math.round(total * 100) / 100;
		const sports = rowsByTotal.get(normalized) ?? [];
		sports.push(sport);
		rowsByTotal.set(normalized, sports);
	}

	return [...rowsByTotal.entries()]
		.map(([total, sports]) => ({
			total,
			sports: sports.sort(byPt),
		}))
		.sort((a, b) => byPt(a.sports[0] ?? "", b.sports[0] ?? ""));
}

/** Most common value in the list; ties broken by the highest value. */
function mostCommonTotal(totals: number[]): number {
	if (totals.length === 0) return 0;

	const counts = new Map<number, number>();
	for (const total of totals) {
		const normalized = Math.round(total * 100) / 100;
		counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
	}

	let best = 0;
	let bestCount = -1;
	for (const [value, count] of counts) {
		if (count > bestCount || (count === bestCount && value > best)) {
			best = value;
			bestCount = count;
		}
	}
	return best;
}
