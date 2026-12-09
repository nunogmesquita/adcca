import { type ReactNode, useState } from "react";
import type { GameStatus, HomeAway } from "@/api/coachCalendar";
import type { TeamCompetition } from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { ClubPicker } from "@/features/games/components/ClubPicker";
import { HOME_VENUE } from "@/features/games/gameRules";
import { t } from "@/i18n";
import { type GameForm, HALF_MINUTES, isMapsUrl } from "../calendar/gameForm";
import { competitionLabel } from "../competitions";

const NAME_MAX = 120;
const SHORT_MAX = 30;
const PHASE_MAX = 60;
/** The picker's last choice: a competition typed for this game alone. */
const OTHER = "__other";
const VENUE_MAX = 160;
const URL_MAX = 500;
const STATUSES: readonly GameStatus[] = ["SCHEDULED", "POSTPONED", "CANCELLED"];

interface GameFieldsProps {
	readonly value: GameForm;
	readonly onChange: (value: GameForm) => void;
	/** The half length belongs to games recorded live (futsal). */
	readonly live?: boolean;
	/**
	 * Whether the game can be postponed or cancelled here: only one already on the calendar; a new
	 * game is always scheduled.
	 */
	readonly showStatus?: boolean;
	/** Shown between the teams and the rest: where the game's day, time and place go. */
	readonly children?: ReactNode;
	/** The team's competitions, kept on Jogos: an official game picks one, or types a one-off. */
	readonly competitions?: readonly TeamCompetition[];
	/** Shown under the club when the form was sent without one. */
	readonly showProblems?: boolean;
}

/** What makes a calendar event a game: the opponent, the competition and the half length. */
export function GameFields({
	value,
	onChange,
	live = true,
	showStatus = false,
	children,
	competitions = [],
	showProblems = false,
}: GameFieldsProps) {
	// A game saved on an entry since removed keeps its name, as a one-off.
	const picked = competitions.find((c) => c.id === value.competitionId);
	const [typing, setTyping] = useState(
		competitions.length > 0 && !picked && value.competition !== "",
	);
	const oneOff = competitions.length === 0 || (!picked && (typing || value.competitionId === ""));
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
			{opponent}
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
			{showStatus && (
				<SelectField
					label={t("games.statusLabel")}
					value={value.status}
					onChange={(v) => set("status", v as GameStatus)}
					options={STATUSES.map((status) => ({
						value: status,
						label: t(`games.status.${status}`),
					}))}
				/>
			)}
			{value.official && (
				<>
					{competitions.length > 0 && (
						<SelectField
							label={t("coach.competition.pick")}
							value={oneOff ? OTHER : value.competitionId}
							onChange={(v) => {
								setTyping(v === OTHER);
								onChange({ ...value, competitionId: v === OTHER ? "" : v });
							}}
							options={[
								...competitions.map((c) => ({ value: c.id, label: competitionLabel(c) })),
								{ value: OTHER, label: t("coach.competition.other") },
							]}
						/>
					)}
					{competitions.length === 0 && (
						<p className="text-xs text-text-light">{t("coach.competition.none")}</p>
					)}
					{oneOff && (
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem]">
							<Field
								label={t("coach.games.competition")}
								value={value.competition}
								onChange={(v) => set("competition", v)}
								maxLength={NAME_MAX}
								hint={competitions.length > 0 ? t("coach.competition.otherHint") : undefined}
							/>
							<Field
								label={t("coach.competition.phase")}
								value={value.serie}
								onChange={(v) => set("serie", v)}
								maxLength={PHASE_MAX}
							/>
						</div>
					)}
					<Field
						label={t("coach.games.round")}
						value={value.round}
						onChange={(v) => set("round", v)}
						maxLength={SHORT_MAX}
					/>
				</>
			)}
		</fieldset>
	);
}
