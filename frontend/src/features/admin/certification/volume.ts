import type { WeekMapTeam } from "@/api/certification";
import { t } from "@/i18n";

/** The weekly training FPF asks for at three stars, by escalão. */
const WEEKLY: Record<string, { trainings: number; minutes: number }> = {
	Iniciados: { trainings: 2, minutes: 180 },
	Juvenis: { trainings: 3, minutes: 240 },
	Juniores: { trainings: 3, minutes: 240 },
};

/** What the certification would find wrong in the teams' weeks, in words. */
export function weekWarnings(teams: readonly WeekMapTeam[]): string[] {
	return teams
		.filter((team) => team.slots.length > 0)
		.flatMap(({ name, level, slots, needsFullCourt }) => {
			const warnings: string[] = [];
			const unknown = slots.filter((slot) => slot.courtShare === null).length;
			if (unknown === 1) {
				warnings.push(t("admin.certification.map.noShareOne", { team: name }));
			} else if (unknown > 1) {
				warnings.push(t("admin.certification.map.noShare", { team: name, count: unknown }));
			}
			// With trainings still to fill in, one of them can be the full court.
			if (needsFullCourt && unknown === 0 && !slots.some((slot) => slot.courtShare === "FULL")) {
				warnings.push(t("admin.certification.map.noFullCourt", { team: name }));
			}
			const asked = WEEKLY[level];
			const minutes = slots.reduce((sum, slot) => sum + slot.minutes, 0);
			if (asked && (slots.length < asked.trainings || minutes < asked.minutes)) {
				warnings.push(
					t("admin.certification.map.volume", {
						team: name,
						trainings: slots.length,
						minutes,
						needTrainings: asked.trainings,
						needMinutes: asked.minutes,
					}),
				);
			}
			return warnings;
		});
}
