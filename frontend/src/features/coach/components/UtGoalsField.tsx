import type { UtGoal } from "@/api/coachPlans";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";

const MAX_GOALS = 3;

interface UtGoalsFieldProps {
	readonly goals: readonly UtGoal[];
	readonly onChange: (goals: UtGoal[]) => void;
}

/** One to three objectives of a session, each linked to the princípio it works on; any can be removed. */
export function UtGoalsField({ goals, onChange }: UtGoalsFieldProps) {
	const referencial = useReferencial();
	const rows: readonly UtGoal[] = goals.length > 0 ? goals : [{ text: "", principle: null }];

	const set = (index: number, goal: UtGoal) =>
		onChange(rows.map((row, i) => (i === index ? goal : row)));

	return (
		<fieldset className="m-0 min-w-0 space-y-2 border-0 p-0">
			<legend className="mb-1 text-sm font-medium text-on-surface">{t("coach.plan.goals")}</legend>
			{rows.map((goal, index) => (
				<div
					// Rows have no identity of their own and only change in place or at the end.
					// biome-ignore lint/suspicious/noArrayIndexKey: see above
					key={index}
					className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_200px_auto]"
				>
					<Field
						label={t("coach.plan.goal", { number: String(index + 1) })}
						value={goal.text}
						maxLength={4000}
						onChange={(text) => set(index, { ...goal, text })}
					/>
					<SelectField
						label={t("coach.plan.goalPrinciple")}
						value={goal.principle ?? ""}
						nullable
						nullLabel="—"
						options={(referencial?.principles ?? []).map((p) => ({ value: p.code, label: p.name }))}
						onChange={(principle) => set(index, { ...goal, principle: principle || null })}
					/>
					<button
						type="button"
						onClick={() => onChange(rows.filter((_, i) => i !== index))}
						aria-label={t("coach.plan.removeGoal", { number: String(index + 1) })}
						className="row-start-1 col-start-2 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center self-end rounded text-text-muted transition hover:text-status-danger-text sm:col-start-3"
					>
						<Icon name="close" size={18} />
					</button>
				</div>
			))}
			{rows.length < MAX_GOALS && (
				<Button
					size="sm"
					variant="outline"
					onClick={() => onChange([...rows, { text: "", principle: null }])}
				>
					{t("coach.plan.addGoal")}
				</Button>
			)}
		</fieldset>
	);
}
