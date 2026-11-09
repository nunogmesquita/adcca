import { type ExerciseDetails, FPF_CATEGORIES, TASK_TYPES } from "@/api/coachLibrary";
import type { PlaySide } from "@/api/coachReferencial";
import { SelectField } from "@/components/form/SelectField";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";

const MAX_PRINCIPLES = 2;

const SIDE_OF_MOMENT: Readonly<Record<string, PlaySide>> = {
	ORGANIZACAO_OFENSIVA: "OFFENSIVE",
	ORGANIZACAO_DEFENSIVA: "DEFENSIVE",
};

interface ExerciseTagsProps {
	readonly details: ExerciseDetails;
	readonly onChange: (details: ExerciseDetails) => void;
	readonly disabled?: boolean;
	/** False for sports without the futsal referencial: only the task type is asked. */
	readonly referencial?: boolean;
}

/** What an exercise trains, in the Referencial's words. Fundamentos follow the chosen princípios. */
export function ExerciseTags({
	details,
	onChange,
	disabled,
	referencial: withReferencial = true,
}: ExerciseTagsProps) {
	const referencial = useReferencial();
	const taskType = (
		<SelectField
			label={t("coach.library.details.taskType")}
			value={details.taskType ?? ""}
			nullable
			nullLabel="—"
			disabled={disabled}
			options={TASK_TYPES.map((value) => ({
				value,
				label: t(`coach.library.details.task.${value}`),
			}))}
			onChange={(value) =>
				onChange({ ...details, taskType: (value || null) as ExerciseDetails["taskType"] })
			}
		/>
	);
	if (!withReferencial) return <div className="sm:col-span-2">{taskType}</div>;
	if (!referencial) return null;

	const side = details.moment ? SIDE_OF_MOMENT[details.moment] : undefined;
	const principles = referencial.principles.filter((p) => !side || p.side === side);
	const chosen = referencial.principles.filter((p) => details.principles.includes(p.code));
	const offered = new Set(chosen.flatMap((p) => p.fundamentos));
	const fundamentos = referencial.fundamentos.filter((f) => offered.has(f.code));
	const nameOf = new Map(
		[...referencial.principles, ...referencial.fundamentos, ...referencial.actions].map((item) => [
			item.code,
			item.name,
		]),
	);
	const labelOf = (code: string) => nameOf.get(code) ?? code;

	const choosePrinciples = (codes: string[]) => {
		const next = codes.slice(-MAX_PRINCIPLES);
		const kept = new Set(
			referencial.principles.filter((p) => next.includes(p.code)).flatMap((p) => p.fundamentos),
		);
		onChange({
			...details,
			principles: next,
			fundamentos: details.fundamentos.filter((code) => kept.has(code)),
		});
	};

	return (
		<div className="space-y-4 sm:col-span-2">
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<SelectField
					label={t("coach.library.details.fpfCategory")}
					value={details.fpfCategory ?? ""}
					nullable
					nullLabel="—"
					disabled={disabled}
					options={FPF_CATEGORIES.map((value) => ({
						value,
						label: t(`coach.library.details.category.${value}`),
					}))}
					onChange={(value) =>
						onChange({
							...details,
							fpfCategory: (value || null) as ExerciseDetails["fpfCategory"],
						})
					}
				/>
				<SelectField
					label={t("coach.library.details.moment")}
					value={details.moment ?? ""}
					nullable
					nullLabel="—"
					disabled={disabled}
					options={referencial.moments.map((m) => ({ value: m.code, label: m.name }))}
					onChange={(value) => onChange({ ...details, moment: value || null })}
				/>
			</div>
			<MultiSelectChips
				label={t("coach.library.details.principles")}
				options={principles.map((p) => p.code)}
				labelOf={labelOf}
				selected={details.principles}
				onChange={choosePrinciples}
				disabled={disabled}
			/>
			{fundamentos.length > 0 && (
				<MultiSelectChips
					label={t("coach.library.details.fundamentos")}
					options={fundamentos.map((f) => f.code)}
					labelOf={labelOf}
					selected={details.fundamentos}
					onChange={(codes) => onChange({ ...details, fundamentos: codes })}
					disabled={disabled}
				/>
			)}
			<details>
				<summary className="min-h-8 cursor-pointer text-sm font-medium text-on-surface">
					{t("coach.library.details.actions")}
				</summary>
				<div className="mt-2">
					<MultiSelectChips
						options={referencial.actions.map((a) => a.code)}
						labelOf={labelOf}
						selected={details.actions}
						onChange={(codes) => onChange({ ...details, actions: codes })}
						disabled={disabled}
					/>
				</div>
			</details>
			{taskType}
		</div>
	);
}
