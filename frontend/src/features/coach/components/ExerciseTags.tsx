import type { ExerciseDetails } from "@/api/coachLibrary";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";

interface ExerciseTagsProps {
	readonly details: ExerciseDetails;
	readonly onChange: (details: ExerciseDetails) => void;
	readonly disabled?: boolean;
	/** False for sports without the futsal referencial: nothing is asked. */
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
	if (!withReferencial) return null;
	if (!referencial) return null;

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
		const kept = new Set(
			referencial.principles.filter((p) => codes.includes(p.code)).flatMap((p) => p.fundamentos),
		);
		onChange({
			...details,
			principles: codes,
			fundamentos: details.fundamentos.filter((code) => kept.has(code)),
		});
	};

	return (
		<div className="space-y-4 sm:col-span-2">
			<MultiSelectChips
				label={t("coach.library.details.principles")}
				options={referencial.principles.map((p) => p.code)}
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
			<MultiSelectChips
				label={t("coach.library.details.actions")}
				options={referencial.actions.map((a) => a.code)}
				labelOf={labelOf}
				selected={details.actions}
				onChange={(codes) => onChange({ ...details, actions: codes })}
				disabled={disabled}
			/>
		</div>
	);
}
