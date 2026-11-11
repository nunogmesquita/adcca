import { useEffect, useState } from "react";
import type { WeekPlan, WeekPlanInput } from "@/api/coachPlan";
import { TextAreaField } from "@/components/form/TextAreaField";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";

const MAX_OBJECTIVES = 6;

interface WeekObjectivesProps {
	readonly week: WeekPlan;
	/** What the current block offers. */
	readonly offered: readonly string[];
	/** The last result, to read beside the note on it. */
	readonly lastGame: string | null;
	readonly readOnly?: boolean;
	readonly onSave: (week: WeekPlanInput) => Promise<void>;
}

/** The week's objectives, picked from its block, and the notes on the last game and the next opponent. */
export function WeekObjectives({ week, offered, lastGame, readOnly, onSave }: WeekObjectivesProps) {
	const [objectives, setObjectives] = useState(week.objectives);
	const [lastGameNotes, setLastGameNotes] = useState(week.lastGameNotes ?? "");
	const [opponentNotes, setOpponentNotes] = useState(week.opponentNotes ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setObjectives(week.objectives);
		setLastGameNotes(week.lastGameNotes ?? "");
		setOpponentNotes(week.opponentNotes ?? "");
	}, [week]);

	const save = async () => {
		setBusy(true);
		setError(null);
		try {
			await onSave({ objectives, lastGameNotes, opponentNotes });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.yearPlan.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	const options = [...new Set([...offered, ...objectives])];

	return (
		<div className="space-y-3">
			{error && <Alert>{error}</Alert>}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<section className="space-y-2 border border-border bg-surface p-3.5">
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.weekObjectives")}
					</h2>
					{options.length === 0 ? (
						<EmptyState variant="section" message={t("coach.yearPlan.noObjectives")} />
					) : (
						<MultiSelectChips
							options={options}
							selected={objectives}
							onChange={(next) => setObjectives(next.slice(-MAX_OBJECTIVES))}
							disabled={readOnly}
						/>
					)}
				</section>
				<section className="space-y-2 border border-border bg-surface p-3.5">
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.lastGame")}
					</h2>
					{lastGame && <p className="text-sm font-semibold text-on-surface">{lastGame}</p>}
					<TextAreaField
						label={t("coach.yearPlan.lastGameNotes")}
						value={lastGameNotes}
						onChange={setLastGameNotes}
						maxLength={2000}
						disabled={readOnly}
					/>
				</section>
				<section className="space-y-2 border border-border bg-surface p-3.5">
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.opponent")}
					</h2>
					<TextAreaField
						label={t("coach.yearPlan.opponentNotes")}
						value={opponentNotes}
						onChange={setOpponentNotes}
						maxLength={2000}
						disabled={readOnly}
					/>
				</section>
			</div>
			{!readOnly && (
				<div className="flex justify-end">
					<Button onClick={save} disabled={busy}>
						{t("coach.yearPlan.saveWeek")}
					</Button>
				</div>
			)}
		</div>
	);
}
