import { t } from "@/i18n";
import { validateZipCode } from "@/utils/validation";
import { Field } from "./Field";

export interface CoachDetailsValue {
	address: string;
	postalCode: string;
	city: string;
	profession: string;
}

interface CoachDetailsFieldsProps {
	value: CoachDetailsValue;
	onChange: (value: CoachDetailsValue) => void;
	/** Read-only when false. */
	editing?: boolean;
}

/** Where a member of the technical team lives and what they do. Sits inside the caller's grid. */
export function CoachDetailsFields({
	value,
	onChange,
	editing = true,
}: Readonly<CoachDetailsFieldsProps>) {
	return (
		<>
			<Field
				label={t("coach.details.address")}
				value={value.address}
				editing={editing}
				maxLength={255}
				autoComplete="street-address"
				onChange={(address) => onChange({ ...value, address })}
			/>
			<Field
				label={t("coach.details.postalCode")}
				value={value.postalCode}
				editing={editing}
				maxLength={8}
				autoComplete="postal-code"
				validate={validateZipCode}
				errorMessage={t("enrollment.validation.invalidZipCode")}
				onChange={(postalCode) => onChange({ ...value, postalCode })}
			/>
			<Field
				label={t("coach.details.city")}
				value={value.city}
				editing={editing}
				maxLength={100}
				onChange={(city) => onChange({ ...value, city })}
			/>
			<Field
				label={t("coach.details.profession")}
				value={value.profession}
				editing={editing}
				maxLength={100}
				onChange={(profession) => onChange({ ...value, profession })}
			/>
		</>
	);
}
