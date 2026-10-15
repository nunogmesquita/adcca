import { ChipGroup } from "@/components/ui";
import { t } from "@/i18n";
import { useFormStep } from "./FormStepContext";

interface YesNoFieldProps {
	readonly question: string;
	/** Radio group name, unique on the page. */
	readonly name: string;
	readonly value: boolean | null;
	readonly onChange: (value: boolean) => void;
	readonly hint?: string;
	readonly className?: string;
}

/** A required Sim/Não question; unanswered, it's flagged once the visitor tries to continue. */
export function YesNoField({ question, name, value, onChange, hint, className }: YesNoFieldProps) {
	const step = useFormStep();
	return (
		<ChipGroup
			legend={question}
			hint={hint}
			name={name}
			options={[
				{ value: "yes", label: t("common.yes") },
				{ value: "no", label: t("common.no") },
			]}
			value={value === null ? null : value ? "yes" : "no"}
			onChange={(v) => onChange(v === "yes")}
			required
			error={value === null && step?.showErrors ? t("components.formField.chooseOne") : null}
			className={className}
		/>
	);
}
