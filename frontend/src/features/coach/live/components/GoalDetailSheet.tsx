import { useState } from "react";
import { SelectField } from "@/components/form/SelectField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { useReferencial } from "../../referencial/useReferencial";
import { GOAL_TYPES, type LiveEvent } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";

interface GoalDetailSheetProps {
	readonly goal: LiveEvent;
	readonly players: readonly LivePlayer[];
	/** Which goal it is, where the game is no longer in front of whoever fills it in. */
	readonly description?: string;
	readonly saving?: boolean;
	readonly error?: string | null;
	readonly onSave: (goal: LiveEvent) => void;
	readonly onCancel: () => void;
}

/** What a one-tap goal left for later: scorer, assist and origin, or the princípio that failed. */
export function GoalDetailSheet({
	goal,
	players,
	description,
	saving,
	error,
	onSave,
	onCancel,
}: GoalDetailSheetProps) {
	const ours = goal.team === "US";
	const referencial = useReferencial();
	const [origin, setOrigin] = useState(goal.outcome ?? "");
	const [scorer, setScorer] = useState(goal.athleteId ?? "");
	const [assist, setAssist] = useState(goal.details?.assistId ?? "");
	const [principle, setPrinciple] = useState(goal.details?.principle ?? "");

	const playerOptions = players.map((p) => ({ value: p.id, label: playerLabel(p) }));
	const ownGoal = origin === "AUTOGOLO";

	const save = () =>
		onSave({
			...goal,
			outcome: origin || null,
			athleteId: ours && !ownGoal ? scorer || null : null,
			details: {
				...goal.details,
				assistId: ours && !ownGoal ? assist || null : null,
				principle: ours ? null : principle || null,
			},
		});

	return (
		<Dialog open onClose={onCancel} title={t("coach.live.completeGoal")} maxWidth="max-w-md">
			<div className="space-y-3">
				{description && <p className="text-sm text-on-surface-variant">{description}</p>}
				{error && <Alert>{error}</Alert>}
				<SelectField
					label={t("coach.live.origin")}
					value={origin}
					nullable
					nullLabel="—"
					options={GOAL_TYPES.map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onChange={setOrigin}
				/>
				{ours && !ownGoal && players.length > 0 && (
					<>
						<SelectField
							label={t("coach.live.scorer")}
							value={scorer}
							nullable
							nullLabel="—"
							options={playerOptions}
							onChange={setScorer}
						/>
						<SelectField
							label={t("coach.live.assist")}
							value={assist}
							nullable
							nullLabel="—"
							options={playerOptions.filter((p) => p.value !== scorer)}
							onChange={setAssist}
						/>
					</>
				)}
				{!ours && referencial && (
					<SelectField
						label={t("coach.live.failedPrinciple")}
						value={principle}
						nullable
						nullLabel="—"
						options={referencial.principles
							.filter((p) => p.side === "DEFENSIVE")
							.map((p) => ({ value: p.code, label: p.name }))}
						onChange={setPrinciple}
					/>
				)}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					{t("coach.live.cancel")}
				</Button>
				<Button onClick={save} loading={saving} loadingText={t("common.saving")}>
					{t("coach.live.saveGoal")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
