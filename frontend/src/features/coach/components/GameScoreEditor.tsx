import { useEffect, useRef } from "react";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import type { GameForm } from "../calendar/gameForm";
import { GameResultFields } from "./GameResultFields";

interface GameScoreEditorProps {
	/** The two sides as the score reads them, home first. */
	readonly homeName: string;
	readonly awayName: string;
	/** Volleyball: the result is typed set by set. */
	readonly sets?: boolean;
	readonly value: GameForm;
	readonly onChange: (value: GameForm) => void;
	readonly onCancel: () => void;
	readonly onSave: () => void;
	readonly saving?: boolean;
	/** Why the result cannot be saved yet. */
	readonly problem?: string | null;
	/** False while the game has a problem the save would refuse, shown or not. */
	readonly canSave?: boolean;
	readonly error?: string | null;
}

const digits = (raw: string) => raw.replace(/\D/g, "").slice(0, 3);

/**
 * The form for a game's result: the two sides' goals (home first, as the score reads), with extra
 * time and penalties below, or the sets for volleyball.
 */
export function GameScoreEditor({
	homeName,
	awayName,
	sets = false,
	value,
	onChange,
	onCancel,
	onSave,
	saving = false,
	problem = null,
	canSave = true,
	error = null,
}: GameScoreEditorProps) {
	const first = useRef<HTMLInputElement>(null);
	useEffect(() => first.current?.focus(), []);

	const homeKey = value.homeAway === "HOME" ? "goalsFor" : "goalsAgainst";
	const awayKey = value.homeAway === "HOME" ? "goalsAgainst" : "goalsFor";
	const goals = (key: "goalsFor" | "goalsAgainst", team: string, ref?: typeof first) => (
		<label className="flex flex-col items-center gap-1 text-xs text-text-light">
			<input
				ref={ref}
				inputMode="numeric"
				value={value[key]}
				onChange={(e) => onChange({ ...value, [key]: digits(e.target.value) })}
				aria-label={t("coach.games.goalsOf", { team })}
				className="h-16 w-20 rounded-lg border border-border bg-surface text-center font-display text-5xl font-extrabold tabular-nums text-on-surface focus:border-primary focus:outline-none"
			/>
			<span className="max-w-24 truncate">{team}</span>
		</label>
	);

	return (
		<form
			aria-label={t("coach.games.result")}
			className="w-full max-w-md space-y-3 rounded-xl border-2 border-status-success-text bg-surface p-4 sm:w-auto"
			onSubmit={(e) => {
				e.preventDefault();
				onSave();
			}}
			onKeyDown={(e) => {
				if (e.key === "Escape") onCancel();
			}}
		>
			{!sets && (
				<div className="flex items-start justify-center gap-3">
					{goals(homeKey, homeName, first)}
					<span className="pt-3 font-display text-4xl font-extrabold">–</span>
					{goals(awayKey, awayName)}
				</div>
			)}
			<GameResultFields value={value} onChange={onChange} sets={sets} withGoals={false} bare />
			{problem && <p className="text-xs text-status-danger-text">{problem}</p>}
			{error && <Alert tone="danger">{error}</Alert>}
			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button
					type="submit"
					loading={saving}
					loadingText={t("common.saving")}
					disabled={saving || problem !== null || !canSave}
				>
					{t("common.save")}
				</Button>
			</div>
		</form>
	);
}
