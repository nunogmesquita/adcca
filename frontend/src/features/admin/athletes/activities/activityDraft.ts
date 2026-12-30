import type {
	ActivityChoice,
	ActivityChoices,
	AthleteActivity,
	AthleteActivityTeam,
	TeamChoice,
} from "@/api/athleteActivities";
import { t } from "@/i18n";

/** A team the athlete is in, and the activity it is through. */
export interface HeldTeam {
	team: AthleteActivityTeam;
	through: AthleteActivity;
}

/** The teams at stake in a change: the activity's own, or those of what it is waiting to replace. */
export function heldTeams(
	editing: AthleteActivity | null,
	all: readonly AthleteActivity[],
): HeldTeam[] {
	if (!editing) return [];
	const replaced = new Set(editing.replaces.map((a) => a.enrollmentId));
	const held =
		editing.status === "ACTIVE" ? [editing] : all.filter((a) => replaced.has(a.enrollmentId));
	return held.flatMap((through) => through.teams.map((team) => ({ team, through })));
}

export function sportOptions(choices: ActivityChoices): { value: string; label: string }[] {
	const sports = [...new Set(choices.activities.map((choice) => choice.sport))];
	return sports.map((sport) => ({ value: sport, label: sport }));
}

/** The sport's levels, each saying why it is different: played up in, full, or already taken. */
export function levelOptions(
	choices: ActivityChoices,
	sport: string,
	editing: AthleteActivity | null,
): { value: string; label: string; disabled: boolean }[] {
	return choices.activities
		.filter((choice) => choice.sport === sport)
		.map((choice) => {
			const isCurrent = choice.activityId === editing?.activityId;
			const notes = [
				choice.playsUp && t("admin.athletes.activities.form.levelNote.playsUp"),
				!isCurrent && choice.enrolled && t("admin.athletes.activities.form.levelNote.enrolled"),
				!isCurrent && !choice.enrolled && placesNote(choice),
			].filter(Boolean);
			return {
				value: choice.activityId,
				label: notes.length > 0 ? `${choice.level} (${notes.join(", ")})` : choice.level,
				disabled: !isCurrent && (choice.enrolled || choice.places === "BLOCK"),
			};
		});
}

function placesNote({ places }: ActivityChoice): string | null {
	if (places === "BLOCK") return t("admin.athletes.activities.form.levelNote.full");
	return places === "WAITLIST" ? t("admin.athletes.activities.form.levelNote.waitlist") : null;
}

/** The level that goes with a sport just picked: the one the athlete has, or their age's if it is one. */
export function levelFor(
	choices: ActivityChoices,
	sport: string,
	editing: AthleteActivity | null,
): string {
	if (editing?.sport === sport) return editing.activityId;
	const own = choices.activities.filter(
		(choice) =>
			choice.sport === sport && !choice.playsUp && !choice.enrolled && choice.places !== "BLOCK",
	);
	return own.length === 1 && own[0] ? own[0].activityId : "";
}

/** The sport's teams to pick from, without those the athlete has through another activity. */
export function teamsToOffer(
	choices: ActivityChoices,
	sport: string,
	all: readonly AthleteActivity[],
	held: readonly HeldTeam[],
): TeamChoice[] {
	const own = new Set(held.map(({ team }) => team.teamId));
	const elsewhere = new Set(
		all
			.flatMap((activity) => activity.teams.map((team) => team.teamId))
			.filter((id) => !own.has(id)),
	);
	return choices.teams.filter((team) => team.sport === sport && !elsewhere.has(team.teamId));
}

/**
 * The teams ticked until the admin says otherwise: those the athlete has, or, in another activity, the
 * ones of the same sport that are not of the level left, and the team a new athlete there goes to.
 */
export function defaultTeamIds(
	choice: ActivityChoice | undefined,
	editing: AthleteActivity | null,
	held: readonly HeldTeam[],
): string[] {
	if (!choice) return [];
	if (choice.activityId === editing?.activityId) return held.map(({ team }) => team.teamId);
	const staying = held
		.filter(({ team, through }) => through.sport === choice.sport && team.level !== through.level)
		.map(({ team }) => team);
	const inNewLevel = staying.some((team) => team.level === choice.level);
	const joined = !inNewLevel && choice.defaultTeamId ? [choice.defaultTeamId] : [];
	return [...staying.map((team) => team.teamId), ...joined];
}
