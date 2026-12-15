import { Field } from "@/components/form/Field";
import { t } from "@/i18n";
import type { GameForm } from "../calendar/gameForm";
import { SetScoresFields } from "./SetScoresFields";

interface GameResultFieldsProps {
	readonly value: GameForm;
	readonly onChange: (value: GameForm) => void;
	/** Volleyball: the result is typed set by set, with no extra time or penalties. */
	readonly sets?: boolean;
	/** False when the goals are typed elsewhere, as in the score editor: only extras show. */
	readonly withGoals?: boolean;
	/** Without its own frame and title, inside a box that already says it is the result. */
	readonly bare?: boolean;
}

/** The result of a game; extra time and penalties only open when the game went to them. */
export function GameResultFields({
	value,
	onChange,
	sets = false,
	withGoals = true,
	bare = false,
}: GameResultFieldsProps) {
	const set = (key: keyof GameForm, next: string) => onChange({ ...value, [key]: next });
	const pair = (forKey: keyof GameForm, againstKey: keyof GameForm, label: string) => (
		<div className="grid grid-cols-2 gap-3">
			<Field
				label={`${label} · ${t("coach.games.goalsFor")}`}
				value={String(value[forKey])}
				onChange={(v) => set(forKey, v)}
				digitsOnly
				maxLength={3}
			/>
			<Field
				label={`${label} · ${t("coach.games.goalsAgainst")}`}
				value={String(value[againstKey])}
				onChange={(v) => set(againstKey, v)}
				digitsOnly
				maxLength={3}
			/>
		</div>
	);

	const toggle = (key: "hadExtraTime" | "hadPenalties", label: string) => (
		<label className="flex items-center gap-2 text-sm text-on-surface">
			<input
				type="checkbox"
				className="checkbox-primary"
				checked={value[key]}
				onChange={(e) => onChange({ ...value, [key]: e.target.checked })}
			/>
			{label}
		</label>
	);

	const fields = sets ? (
		<SetScoresFields value={value.sets} onChange={(next) => onChange({ ...value, sets: next })} />
	) : (
		<>
			{withGoals && pair("goalsFor", "goalsAgainst", t("coach.games.result"))}
			<div className="flex flex-wrap gap-x-6 gap-y-2">
				{toggle("hadExtraTime", t("coach.games.hadExtraTime"))}
				{toggle("hadPenalties", t("coach.games.hadPenalties"))}
			</div>
			{value.hadExtraTime && pair("extraTimeFor", "extraTimeAgainst", t("coach.games.extraTime"))}
			{value.hadPenalties && pair("penaltiesFor", "penaltiesAgainst", t("coach.games.penalties"))}
		</>
	);
	if (bare) return <div className="space-y-3">{fields}</div>;
	return (
		<fieldset className="space-y-3 rounded-lg border border-border p-3">
			<legend className="px-1 text-sm font-semibold text-on-surface">
				{t("coach.games.result")}
			</legend>
			{fields}
		</fieldset>
	);
}
