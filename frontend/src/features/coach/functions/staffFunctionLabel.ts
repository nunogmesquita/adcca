import type { StaffFunctionEntry } from "@/api/coachTeams";
import { t } from "@/i18n";

/** The name of a function as people read it: "Outro" shows its own label. */
export function staffFunctionLabel(entry: StaffFunctionEntry): string {
	if (entry.function === "OUTRO" && entry.label) return entry.label;
	return t(`coach.staff.function.${entry.function}`);
}
