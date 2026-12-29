import { useState } from "react";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { GoalDetailSheet } from "../live/components/GoalDetailSheet";
import type { LiveEvent } from "../live/liveGame";
import type { LivePlayer } from "../live/livePlayers";

interface GoalCompletionProps {
	/** The goals to fill in, one after the other. */
	readonly goals: readonly LiveEvent[];
	/** Who could have scored; empty when the game doesn't record players. */
	readonly players: readonly LivePlayer[];
	readonly describe: (goal: LiveEvent) => string;
	readonly onSave: (goal: LiveEvent) => Promise<void>;
	readonly onClose: () => void;
}

/** After the game: the same dialog as in the live game, for one goal or for several in a row. */
export function GoalCompletion({ goals, players, describe, onSave, onClose }: GoalCompletionProps) {
	const [index, setIndex] = useState(0);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const goal = goals[index];
	if (!goal) return null;

	const save = async (next: LiveEvent) => {
		setSaving(true);
		setError(null);
		try {
			await onSave(next);
			if (index + 1 < goals.length) setIndex(index + 1);
			else onClose();
		} catch (err) {
			setError(errorMessage(err, t("coach.stats.correctionError")));
		} finally {
			setSaving(false);
		}
	};

	const step = t("coach.stats.goalOf", { index: String(index + 1), total: String(goals.length) });
	return (
		<GoalDetailSheet
			key={goal.id}
			goal={goal}
			players={players}
			description={goals.length > 1 ? `${step} · ${describe(goal)}` : describe(goal)}
			saving={saving}
			error={error}
			onSave={(next) => void save(next)}
			onCancel={onClose}
		/>
	);
}
