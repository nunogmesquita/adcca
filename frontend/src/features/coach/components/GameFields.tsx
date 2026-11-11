import type { AnalysisMode, HomeAway } from "@/api/coachCalendar";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { t } from "@/i18n";
import { type GameForm, HALF_MINUTES } from "../calendar/gameForm";

const NAME_MAX = 120;
const SHORT_MAX = 30;
const VENUE_MAX = 160;

interface GameFieldsProps {
	readonly value: GameForm;
	readonly onChange: (value: GameForm) => void;
	/** The half length and the recording mode belong to games recorded live (futsal). */
	readonly live?: boolean;
	/** Our team, shown beside the opponent: first when the game is at home, second when away. */
	readonly teamName?: string;
}

/** What makes a calendar event a game: the opponent, the competition, the half length and the mode. */
export function GameFields({ value, onChange, live = true, teamName }: GameFieldsProps) {
	const set = <K extends keyof GameForm>(key: K, next: GameForm[K]) =>
		onChange({ ...value, [key]: next });

	const opponent = (
		<Field
			key="opponent"
			label={t("coach.games.opponent")}
			value={value.opponent}
			onChange={(v) => set("opponent", v)}
			maxLength={NAME_MAX}
			required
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
			<Field
				label={t("coach.games.competition")}
				value={value.competition}
				onChange={(v) => set("competition", v)}
				maxLength={NAME_MAX}
			/>
			<div className="grid grid-cols-2 gap-3">
				<Field
					label={t("coach.games.serie")}
					value={value.serie}
					onChange={(v) => set("serie", v)}
					maxLength={SHORT_MAX}
				/>
				<Field
					label={t("coach.games.round")}
					value={value.round}
					onChange={(v) => set("round", v)}
					maxLength={SHORT_MAX}
				/>
			</div>
			<Field
				label={t("coach.games.venue")}
				value={value.venue}
				onChange={(v) => set("venue", v)}
				maxLength={VENUE_MAX}
			/>
			{live && (
				<ChipGroup<AnalysisMode>
					legend={t("coach.games.analysisMode")}
					name="analysis-mode"
					options={[
						{ value: "SIMPLE", label: t("coach.games.modeSimple") },
						{ value: "ADVANCED", label: t("coach.games.modeAdvanced") },
					]}
					value={value.analysisMode}
					onChange={(v) => set("analysisMode", v)}
				/>
			)}
			<div className="flex flex-wrap gap-x-6">
				<CheckboxField
					label={t("coach.games.official")}
					checked={value.official}
					onChange={(v) => set("official", v)}
				/>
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
