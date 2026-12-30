import { RELATION_OPTIONS } from "@/data/constants";
import { t } from "@/i18n";
import { SelectField } from "./SelectField";

interface RelationFieldProps {
	/** Empty while none is chosen. */
	readonly value: string;
	readonly onChange: (relation: string) => void;
	readonly editing?: boolean;
}

/** What a guardian is to the athlete; whoever has one must say it. */
export function RelationField({ value, onChange, editing }: RelationFieldProps) {
	return (
		<SelectField
			label={t("admin.shared.fieldLabels.relation")}
			value={value}
			options={RELATION_OPTIONS}
			placeholder={value === "" ? t("common.select") : undefined}
			required
			editing={editing}
			onChange={onChange}
		/>
	);
}
