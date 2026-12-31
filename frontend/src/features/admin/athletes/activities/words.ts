import type { ActivityName, AthleteActivityTeam } from "@/api/athleteActivities";
import type { AthleteDetail } from "@/api/athletes";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { type PlayerPosition, positionLabel } from "@/utils/playerPosition";
import { firstName } from "@/utils/shortName";

/** "Futsal · Infantis". */
export function activityName({ sport, level }: ActivityName): string {
	return t("admin.athletes.activities.name", { sport, level });
}

/** "Infantis A, nº 7, pivô (joga acima)". */
export function teamText(team: AthleteActivityTeam): string {
	const text = [
		team.name,
		team.jerseyNumber == null
			? null
			: t("admin.athletes.activities.number", { number: team.jerseyNumber }),
		team.position && positionLabel(team.position as PlayerPosition).toLocaleLowerCase("pt-PT"),
	]
		.filter(Boolean)
		.join(", ");
	return team.playsUp ? t("admin.athletes.activities.playsUp", { team: text }) : text;
}

/** "O Martim". */
export function athleteText(athlete: Pick<AthleteDetail, "name" | "gender">): string {
	return t(`gendered.${genderKey(athlete.gender)}.who`, { name: firstName(athlete.name) });
}

/** Which wording under `activities.guardian` a guardian takes: only a mother is known to be a woman. */
export function guardianKey(relation: string): "M" | "F" {
	return relation === "MAE" ? "F" : "M";
}
