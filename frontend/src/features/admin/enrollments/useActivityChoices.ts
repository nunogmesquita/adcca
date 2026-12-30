import { useEffect, useRef, useState } from "react";
import { fetchLevelsBySport, fetchSports } from "@/api/activities";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { levelsOpenToAdmin, sportsOpenToAdmin } from "@/utils/activityEligibility";
import { parseLocalDate } from "@/utils/dateUtils";
import type { SelectionEntry } from "./enrollmentValues";

/**
 * The sports and levels an admin may enrol an athlete in. Once the birth date is known, only the
 * levels they may join (eligible, or one up) and the sports with such a level. A [picked] sport
 * stays listed, so that its row keeps it, and so does each activity already [saved].
 */
export function useActivityChoices(
	athlete: Readonly<{ birthDate: string; schoolYear: string }>,
	picked: readonly SelectionEntry[],
	saved: readonly SelectionEntry[] = [],
): { sports: string[]; levelsBySport: Record<string, string[]> } {
	const { activities } = useActivityGroups();
	const [sports, setSports] = useState<string[]>([]);
	const [levelsBySport, setLevelsBySport] = useState<Record<string, string[]>>({});
	const asked = useRef(new Set<string>());

	useEffect(() => {
		fetchSports().then(setSports).catch(reportRequestFailure);
	}, []);

	const pickedSports = [...new Set(picked.map((entry) => entry.sport))].filter(Boolean);
	// biome-ignore lint/correctness/useExhaustiveDependencies: only a change of the sports picked asks for more levels
	useEffect(() => {
		for (const sport of pickedSports) {
			if (asked.current.has(sport)) continue;
			asked.current.add(sport);
			fetchLevelsBySport(sport)
				.then((levels) => setLevelsBySport((now) => ({ ...now, [sport]: levels })))
				.catch((error: unknown) => {
					// Picking the sport again asks once more.
					asked.current.delete(sport);
					reportRequestFailure(error);
				});
		}
	}, [pickedSports.join("|")]);

	if (!athlete.birthDate) return { sports, levelsBySport };

	const who = {
		birthYear: parseLocalDate(athlete.birthDate).getFullYear(),
		schoolYear: athlete.schoolYear,
	};
	const isOpen = (sport: string, level: string) =>
		levelsOpenToAdmin(activities, sport, who).includes(level) ||
		saved.some((entry) => entry.sport === sport && entry.level === level);
	return {
		sports: sportsOpenToAdmin(activities, sports, who, [
			...pickedSports,
			...saved.map((entry) => entry.sport),
		]),
		levelsBySport: Object.fromEntries(
			Object.entries(levelsBySport).map(([sport, levels]) => [
				sport,
				levels.filter((level) => isOpen(sport, level)),
			]),
		),
	};
}
