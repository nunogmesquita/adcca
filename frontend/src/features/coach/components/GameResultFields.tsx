import { Field } from "@/components/form/Field";
import { t } from "@/i18n";
import type { GameForm } from "../calendar/gameForm";
import { SetScoresFields } from "./SetScoresFields";

interface GameResultFieldsProps {
	readonly value: GameForm;
	readonly onChange: (value: GameForm) => void;
	/** Volleyball: the result is typed set by set, with no extra time or penalties. */
	readonly sets?: boolean;
}

/** The result of a game; extra time and penalties are only for games that needed them. */
export function GameResultFields({ value, onChange, sets = false }: GameResultFieldsProps) {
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

	return (
		<fieldset className="space-y-3 rounded-lg border border-border p-3">
			<legend className="px-1 text-sm font-semibold text-on-surface">
				{t("coach.games.result")}
			</legend>
			{sets ? (
				<SetScoresFields
					value={value.sets}
					onChange={(next) => onChange({ ...value, sets: next })}
				/>
			) : (
				<>
					{pair("goalsFor", "goalsAgainst", t("coach.games.result"))}
					<p className="text-xs text-text-light">{t("coach.games.extraTimeHint")}</p>
					{pair("extraTimeFor", "extraTimeAgainst", t("coach.games.extraTime"))}
					{pair("penaltiesFor", "penaltiesAgainst", t("coach.games.penalties"))}
				</>
			)}
		</fieldset>
	);
}
