import type { ReactNode } from "react";
import type { GameStatus, HomeAway } from "@/api/coachCalendar";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { ClubPicker } from "@/features/games/components/ClubPicker";
import { HOME_VENUE } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { type GameForm, HALF_MINUTES, isMapsUrl } from "../calendar/gameForm";

const NAME_MAX = 120;
const SHORT_MAX = 30;
const VENUE_MAX = 160;
const URL_MAX = 500;
const STATUSES: readonly GameStatus[] = ["SCHEDULED", "POSTPONED", "CANCELLED"];

interface GameFieldsProps {
	readonly value: GameForm;
	readonly onChange: (value: GameForm) => void;
	/** The half length and the player records belong to games recorded live (futsal). */
	readonly live?: boolean;
	/** Our team, shown beside the opponent: first when the game is at home, second when away. */
	readonly teamName?: string;
	/** Shown between the teams and the rest: where the game's day, time and place go. */
	readonly children?: ReactNode;
	/** The team's competition (set in the macrociclo): an official game belongs to it. */
	readonly competition?: { competitionName: string; serie: number | null } | null;
	/** Shown under the club when the form was sent without one. */
	readonly showProblems?: boolean;
}

/** What makes a calendar event a game: the opponent, the competition, the half length and whether players are recorded. */
export function GameFields({
	value,
	onChange,
	live = true,
	teamName,
	children,
	competition = null,
	showProblems = false,
}: GameFieldsProps) {
	const set = <K extends keyof GameForm>(key: K, next: GameForm[K]) =>
		onChange({ ...value, [key]: next });

	const opponent = (
		<ClubPicker
			key="opponent"
			value={value.opponentClubId ? { id: value.opponentClubId, name: value.opponent } : null}
			errorMessage={showProblems && !value.opponentClubId ? t("games.club.required") : undefined}
			onChange={(club) =>
				onChange({
					...value,
					opponentClubId: club?.id ?? "",
					opponent: club?.name ?? "",
					// An away game is usually at the club's own pavilion.
					venue: club?.pavilionName ?? value.venue,
					venueMapsUrl: club?.pavilionMapsUrl ?? (club?.pavilionName ? "" : value.venueMapsUrl),
				})
			}
		/>
	);
	const ours = teamName ? (
		<Field
			key="ours"
			label={t("coach.games.ourTeam")}
			value={teamName}
			editing={false}
			onChange={() => undefined}
		/>
	) : null;
	// The home team is listed first, as on the match sheet.
	const teams = value.homeAway === "HOME" ? [ours, opponent] : [opponent, ours];

	return (
		<fieldset className="space-y-3 rounded-lg border border-border p-3">
			<legend className="px-1 text-sm font-semibold text-on-surface">
				{t("coach.games.details")}
			</legend>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<SelectField
					label={t("coach.games.kind")}
					value={value.official ? "official" : "friendly"}
					onChange={(v) => set("official", v === "official")}
					options={[
						{ value: "official", label: t("coach.games.kindOfficial") },
						{ value: "friendly", label: t("coach.games.kindFriendly") },
					]}
				/>
				<SelectField
					label={t("coach.games.homeAway")}
					value={value.homeAway}
					onChange={(v) => set("homeAway", v as HomeAway)}
					options={[
						{ value: "HOME", label: t("coach.games.home") },
						{ value: "AWAY", label: t("coach.games.away") },
					]}
				/>
				{live && (
					<SelectField
						label={t("coach.games.halfMinutes")}
						value={value.halfMinutes}
						onChange={(v) => set("halfMinutes", v as GameForm["halfMinutes"])}
						options={HALF_MINUTES.map((m) => ({
							value: m,
							label: t("coach.games.halfMinutesValue", { minutes: m }),
						}))}
					/>
				)}
			</div>
			{teams}
			{children}
			{value.homeAway === "HOME" ? (
				<Field
					label={t("games.venue")}
					value={HOME_VENUE}
					hint={t("games.homeVenueHint")}
					editing={false}
					onChange={() => undefined}
				/>
			) : (
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<Field
						label={t("games.venue")}
						value={value.venue}
						onChange={(v) => set("venue", v)}
						maxLength={VENUE_MAX}
						hint={t("games.awayVenueHint")}
					/>
					<Field
						label={t("games.venueMapsUrl")}
						value={value.venueMapsUrl}
						onChange={(v) => set("venueMapsUrl", v)}
						maxLength={URL_MAX}
						placeholder={t("games.club.optional")}
						validate={isMapsUrl}
						errorMessage={t("games.mapsUrlInvalid")}
					/>
				</div>
			)}
			<SelectField
				label={t("games.statusLabel")}
				value={value.status}
				onChange={(v) => set("status", v as GameStatus)}
				options={STATUSES.map((status) => ({ value: status, label: t(`games.status.${status}`) }))}
			/>
			{value.official && (
				<>
					{competition ? (
						<Field
							label={t("coach.games.competition")}
							value={
								competition.serie == null
									? competition.competitionName
									: `${competition.competitionName} · ${t("coach.games.serie")} ${competition.serie}`
							}
							hint={t("coach.games.competitionFromTeam")}
							editing={false}
							onChange={() => undefined}
						/>
					) : (
						<>
							<p className="text-xs text-text-light">{t("coach.games.competitionMissing")}</p>
							<Field
								label={t("coach.games.competition")}
								value={value.competition}
								onChange={(v) => set("competition", v)}
								maxLength={NAME_MAX}
							/>
							<Field
								label={t("coach.games.serie")}
								value={value.serie}
								onChange={(v) => set("serie", v)}
								maxLength={SHORT_MAX}
							/>
						</>
					)}
					<Field
						label={t("coach.games.round")}
						value={value.round}
						onChange={(v) => set("round", v)}
						maxLength={SHORT_MAX}
					/>
				</>
			)}
			<div className="flex flex-wrap gap-x-6">
				{live && (
					<CheckboxField
						label={t("coach.games.recordPlayers")}
						checked={value.recordPlayers}
						onChange={(v) => set("recordPlayers", v)}
					/>
				)}
			</div>
		</fieldset>
	);
}
