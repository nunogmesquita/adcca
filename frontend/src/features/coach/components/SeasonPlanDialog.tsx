import { type FormEvent, useState } from "react";
import type { SeasonPlan, SeasonPlanInput } from "@/api/coachPlan";
import { Field } from "@/components/form/Field";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface SeasonPlanDialogProps {
	readonly plan: SeasonPlan;
	readonly onSave: (plan: SeasonPlanInput) => Promise<void>;
	readonly onClose: () => void;
}

/** When the team competes and what it wants from the year; its competitions are kept on Jogos. */
export function SeasonPlanDialog({ plan, onSave, onClose }: SeasonPlanDialogProps) {
	const [competitiveStart, setStart] = useState(plan.competitiveStart ?? "");
	const [competitiveEnd, setEnd] = useState(plan.competitiveEnd ?? "");
	const [objectives, setObjectives] = useState(plan.objectives ?? "");
	const [questions, setQuestions] = useState(plan.questions ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			await onSave({
				competitiveStart: competitiveStart || null,
				competitiveEnd: competitiveEnd || null,
				objectives,
				questions,
			});
			onClose();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.yearPlan.errorSave"));
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.yearPlan.seasonTitle")}>
			<form onSubmit={submit} className="space-y-4">
				{error && <Alert>{error}</Alert>}
				<div className="grid grid-cols-2 gap-4">
					<Field
						label={t("coach.yearPlan.competitiveStart")}
						type="date"
						value={competitiveStart}
						onChange={setStart}
					/>
					<Field
						label={t("coach.yearPlan.competitiveEnd")}
						type="date"
						value={competitiveEnd}
						onChange={setEnd}
					/>
				</div>
				<TextAreaField
					label={t("coach.yearPlan.objectives")}
					value={objectives}
					onChange={setObjectives}
					rows={4}
					maxLength={4000}
				/>
				<TextAreaField
					label={t("coach.yearPlan.questions")}
					value={questions}
					onChange={setQuestions}
					rows={4}
					maxLength={4000}
				/>
				<DialogFooter>
					<Button variant="outline" disabled={busy} onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={busy}>
						{t("common.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
