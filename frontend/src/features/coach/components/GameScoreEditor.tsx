import { useEffect, useRef } from "react";
import { Alert, Button, Icon } from "@/components/ui";
import { t } from "@/i18n";
import type { GameForm } from "../calendar/gameForm";
import { GameResultFields } from "./GameResultFields";
import { ScoreBadge } from "./ScoreBadge";

interface GameScoreEditorProps {
	/** The two sides as the score reads them, home first. */
	readonly homeName: string;
	readonly awayName: string;
	/** "2 – 4", home first; null while there is no result. */
	readonly score: string | null;
	readonly result: "win" | "draw" | "loss" | null;
	/** Volleyball's points per set, shown under the score. */
	readonly setsLine?: string | null;
	/** Volleyball: the result is typed set by set. */
	readonly sets?: boolean;
	/** Without a connection the score is only shown. */
	readonly readOnly?: boolean;
	/** The game's form while the score is being edited; null shows the score. */
	readonly value: GameForm | null;
	readonly onOpen: () => void;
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
 * A game's score that is edited where it is shown: a click turns it into the two sides' goals
 * (home first, as it reads), with extra time and penalties below, or into the sets for volleyball.
 */
export function GameScoreEditor({
	homeName,
	awayName,
	score,
	result,
	setsLine,
	sets = false,
	readOnly = false,
	value,
	onOpen,
	onChange,
	onCancel,
	onSave,
	saving = false,
	problem = null,
	canSave = true,
	error = null,
}: GameScoreEditorProps) {
	const first = useRef<HTMLInputElement>(null);
	const editing = value !== null;
	useEffect(() => {
		if (editing) first.current?.focus();
	}, [editing]);

	if (!value) {
		const shown = score && result && <ScoreBadge score={score} result={result} size="lg" />;
		if (readOnly) return shown ? <div className="text-right">{shown}</div> : null;
		return (
			<div className="text-right">
				{shown ? (
					<button
						type="button"
						onClick={onOpen}
						aria-label={t("coach.games.editResult")}
						title={t("coach.games.editResult")}
						className="group relative rounded-lg transition hover:ring-2 hover:ring-current hover:ring-offset-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
					>
						{shown}
						<Icon
							name="edit"
							size={16}
							className="absolute top-1.5 right-1.5 opacity-50 group-hover:opacity-100"
						/>
					</button>
				) : (
					<Button variant="outline" onClick={onOpen}>
						<Icon name="scoreboard" size={18} />
						{t("coach.games.addResult")}
					</Button>
				)}
				{setsLine && <p className="mt-1 text-xs tabular-nums text-text-light">{setsLine}</p>}
			</div>
		);
	}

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
