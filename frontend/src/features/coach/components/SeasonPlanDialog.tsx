import { useState } from "react";
import type { SeasonPlan, SeasonPlanInput } from "@/api/coachPlan";
import { Field } from "@/components/form/Field";
import { TextAreaField } from "@/components/form/TextAreaField";
import { FormDialog } from "@/components/ui/FormDialog";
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

	const save = async () => {
		await onSave({
			competitiveStart: competitiveStart || null,
			competitiveEnd: competitiveEnd || null,
			objectives,
		});
		onClose();
	};

	return (
		<FormDialog title={t("coach.yearPlan.seasonTitle")} onSubmit={save} onClose={onClose}>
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
		</FormDialog>
	);
}
