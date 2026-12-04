import type { Gender } from "@/api/coaches";
import { t } from "@/i18n";
import { SelectField } from "./SelectField";

interface GenderFieldProps {
	/** Empty while none is chosen, e.g. an older record. */
	readonly value: Gender | (string & {});
	readonly onChange: (gender: Gender) => void;
	readonly required?: boolean;
	readonly editing?: boolean;
}

/** Masculino or Feminino, the same select wherever a person's gender is asked. */
export function GenderField({ value, onChange, required, editing }: GenderFieldProps) {
	return (
		<SelectField
			label={t("admin.shared.fieldLabels.gender")}
			value={value}
			options={[
				{ value: "M", label: t("data.genders.M") },
				{ value: "F", label: t("data.genders.F") },
			]}
			placeholder={value === "" ? t("common.select") : undefined}
			required={required}
			editing={editing}
			onChange={(v) => onChange(v as Gender)}
		/>
	);
}
