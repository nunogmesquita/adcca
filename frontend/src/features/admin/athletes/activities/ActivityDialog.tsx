import { useState } from "react";
import {
	type AthleteActivities,
	type AthleteActivity,
	addAthleteActivity,
	changeAthleteActivity,
	fetchActivityChoices,
	PLACES_CHANGED,
	previewActivityChange,
} from "@/api/athleteActivities";
import type { AthleteDetail } from "@/api/athletes";
import { ApiError } from "@/api/http";
import { ConsentCheckbox, SelectField } from "@/components/form";
import { Alert, FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { shortName } from "@/utils/shortName";
import {
	defaultTeamIds,
	heldTeams,
	levelFor,
	levelOptions,
	sportOptions,
	teamsToOffer,
} from "./activityDraft";
import { ChangeSummary } from "./ChangeSummary";
import { activityChangeRows, teamsOnlyRows } from "./changeRows";
import { TeamChecklist } from "./TeamChecklist";
import { activityName, athleteText, guardianKey } from "./words";

interface ActivityDialogProps {
	readonly athlete: AthleteDetail;
	/** What the athlete has now. */
	readonly current: AthleteActivities;
	/** The one to change; null to add one. */
	readonly editing: AthleteActivity | null;
	readonly onClose: () => void;
	readonly onSaved: () => void;
}

/**
 * Adds an activity to an athlete, or changes one: its sport, level and teams. It says what that does
 * to the fee, the teams and the waiting list, so the button at the end is the confirmation.
 */
export function ActivityDialog({
	athlete,
	current,
	editing,
	onClose,
	onSaved,
}: ActivityDialogProps) {
	const [season, setSeason] = useState(editing?.season ?? current.seasons[0] ?? "");
	const [sport, setSport] = useState(editing?.sport ?? "");
	const [activityId, setActivityId] = useState(editing?.activityId ?? "");
	/** Null until the admin ticks something: the teams then follow the activity. */
	const [pickedTeams, setPickedTeams] = useState<string[] | null>(null);
	const [paperConsents, setPaperConsents] = useState(false);

	const load = useAsync(() => fetchActivityChoices(athlete.id, season), [athlete.id, season]);
	const choices = load.data;
	const changesActivity = activityId !== "" && activityId !== editing?.activityId;
	const preview = useAsync(
		async () => ({
			activityId,
			effects: await previewActivityChange(athlete.id, activityId, editing?.enrollmentId),
		}),
		[athlete.id, activityId, editing?.enrollmentId],
		changesActivity,
	);
	// The answer about the activity picked before this one says nothing about it.
	const effects =
		changesActivity && preview.data?.activityId === activityId ? preview.data.effects : null;

	const choice = choices?.activities.find((option) => option.activityId === activityId);
	const waits = changesActivity
		? (effects?.waitlisted ?? choice?.places === "WAITLIST")
		: editing?.status === "WAITLISTED";
	const held = heldTeams(editing, current.activities);
	const offered = choices ? teamsToOffer(choices, sport, current.activities, held) : [];
	const teamIds = waits ? [] : (pickedTeams ?? defaultTeamIds(choice, editing, held));
	const left = held.map(({ team }) => team).filter((team) => !teamIds.includes(team.teamId));
	const joined = offered.filter(
		(team) => teamIds.includes(team.teamId) && !held.some((h) => h.team.teamId === team.teamId),
	);
	const changesTeams = !changesActivity && !waits && left.length + joined.length > 0;
	const createsTeam = changesActivity && !choice?.hasTeams && teamIds.length === 0;

	function pickActivity(nextSport: string, nextId: string) {
		setSport(nextSport);
		setActivityId(nextId);
		setPickedTeams(null);
	}

	async function save() {
		const request = { activityId, teamIds, waitlisted: waits && changesActivity };
		try {
			if (editing) await changeAthleteActivity(athlete.id, editing.enrollmentId, request);
			else await addAthleteActivity(athlete.id, { ...request, paperConsents });
		} catch (err) {
			if (err instanceof ApiError && err.code === PLACES_CHANGED) {
				load.refresh();
				preview.refresh();
			}
			throw err;
		}
		onSaved();
	}

	return (
		<FormDialog
			title={
				editing
					? t("admin.athletes.activities.edit", { activity: activityName(editing) })
					: t("admin.athletes.activities.add")
			}
			description={t("admin.athletes.activities.who", { name: shortName(athlete.name), season })}
			submitLabel={editing ? t("common.save") : t("admin.athletes.activities.add")}
			submittingLabel={editing ? t("common.saving") : t("admin.athletes.activities.adding")}
			submitDisabled={changesActivity ? !effects : !changesTeams}
			onSubmit={save}
			onClose={onClose}
		>
			{!editing && current.seasons.length > 1 && (
				<SelectField
					label={t("admin.athletes.activities.form.season")}
					value={season}
					options={current.seasons.map((name) => ({ value: name, label: name }))}
					onChange={(next) => {
						setSeason(next);
						pickActivity("", "");
					}}
				/>
			)}
			{load.status === "loading" && <LoadingState />}
			{load.status === "error" && (
				<LoadError
					message={errorMessage(load.error, t("common.loadError"))}
					onRetry={load.reload}
				/>
			)}
			{choices?.activities.length === 0 && (
				<Alert tone="info">{t("admin.athletes.activities.form.noneOpen")}</Alert>
			)}
			{choices && choices.activities.length > 0 && (
				<>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<SelectField
							label={t("admin.athletes.activities.form.sport")}
							required
							value={sport}
							options={sportOptions(choices)}
							placeholder={editing ? undefined : t("admin.athletes.activities.form.pickSport")}
							onChange={(next) => pickActivity(next, levelFor(choices, next, editing))}
						/>
						<SelectField
							label={t("admin.athletes.activities.form.level")}
							required
							disabled={!sport}
							value={activityId}
							options={levelOptions(choices, sport, editing)}
							placeholder={activityId ? undefined : t("admin.athletes.activities.form.pickLevel")}
							onChange={(next) => pickActivity(sport, next)}
						/>
					</div>
					{effects?.waitlisted && choice && (
						<Alert tone="warning">
							{t(
								effects.keeps.length > 0
									? "admin.athletes.activities.full.waitsKeeping"
									: "admin.athletes.activities.full.waits",
								{
									activity: activityName(choice),
									athlete: athleteText(athlete),
									kept: effects.keeps.map(activityName).join(", "),
									guardian: t(
										`admin.athletes.activities.guardian.${guardianKey(athlete.parent.relation)}.named`,
									),
								},
							)}
						</Alert>
					)}
					{choice && !waits && (
						<TeamChecklist
							teams={offered}
							level={choice.level}
							playsUp={choice.playsUp}
							picked={teamIds}
							onChange={setPickedTeams}
							emptyMessage={
								createsTeam
									? t("admin.athletes.activities.form.firstTeam", { team: choice.level })
									: t("admin.athletes.activities.form.noTeams")
							}
						/>
					)}
					{!editing && !current.consentsOnFile && (
						<div>
							<ConsentCheckbox checked={paperConsents} onChange={setPaperConsents}>
								{t("admin.athletes.activities.form.paperConsents")}
							</ConsentCheckbox>
							<p className="ml-8 text-sm text-text-light">
								{t(
									`admin.athletes.activities.guardian.${guardianKey(athlete.parent.relation)}.noConsents`,
								)}
							</p>
						</div>
					)}
				</>
			)}
			{changesActivity && preview.status === "loading" && <LoadingState rows={2} />}
			{changesActivity && preview.status === "error" && (
				<LoadError
					message={errorMessage(preview.error, t("common.loadError"))}
					onRetry={preview.reload}
				/>
			)}
			{effects && (
				<ChangeSummary rows={activityChangeRows({ athlete, editing, effects, held, left })} />
			)}
			{changesTeams && <ChangeSummary rows={teamsOnlyRows(left, joined)} />}
		</FormDialog>
	);
}
