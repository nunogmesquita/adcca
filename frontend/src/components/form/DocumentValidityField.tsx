import { t } from "@/i18n";
import { CcValidityWarning } from "./CcValidityWarning";
import { Field } from "./Field";

interface DocumentValidityFieldProps {
	/** An ISO date, or empty. */
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly editing?: boolean;
}

/** Until when an identity document is valid; says so when that is past, or before the season ends. */
export function DocumentValidityField({
	value,
	onChange,
	editing = true,
}: DocumentValidityFieldProps) {
	return (
		<div>
			<Field
				label={t("components.idDocument.validityLabel")}
				value={value}
				type="date"
				editing={editing}
				onChange={onChange}
			/>
			{editing && value && <CcValidityWarning ccValidity={value} />}
		</div>
	);
}
