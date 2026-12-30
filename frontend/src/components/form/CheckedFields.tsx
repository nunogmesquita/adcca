import { t } from "@/i18n";
import {
	validationMessages as msg,
	normalizePhone,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
} from "@/utils/validation";
import { Field, type FieldProps } from "./Field";

/** What is left to choose once the field knows its format, its length and what is wrong with it. */
type CheckedFieldProps = Readonly<
	Pick<
		FieldProps,
		"value" | "onChange" | "required" | "editing" | "hint" | "autoComplete" | "colSpan"
	> & {
		/** The usual name of the field when absent. */
		label?: string;
	}
>;

/** A Portuguese tax number. */
export function NifField({
	label = t("admin.shared.fieldLabels.nif"),
	...field
}: CheckedFieldProps) {
	return (
		<Field
			{...field}
			label={label}
			digitsOnly
			maxLength={9}
			validate={validateNif}
			errorMessage={msg.invalidNif}
		/>
	);
}

/** A Portuguese mobile number; pasted with +351 or spaces, it is reduced to its nine digits. */
export function PhoneField({
	label = t("admin.shared.fieldLabels.phone"),
	...field
}: CheckedFieldProps) {
	return (
		<Field
			{...field}
			label={label}
			type="tel"
			inputFilter={normalizePhone}
			maxLength={17}
			validate={validatePhone}
			errorMessage={msg.invalidPhone}
		/>
	);
}

export function EmailField({
	label = t("admin.shared.fieldLabels.email"),
	...field
}: CheckedFieldProps) {
	return (
		<Field
			{...field}
			label={label}
			type="email"
			maxLength={255}
			validate={validateEmail}
			errorMessage={msg.invalidEmail}
		/>
	);
}

/** A Portuguese postal code: the dash goes in by itself. */
export function ZipCodeField({
	label = t("admin.shared.fieldLabels.zipCode"),
	...field
}: CheckedFieldProps) {
	return (
		<Field
			{...field}
			label={label}
			zipCode
			validate={validateZipCode}
			errorMessage={msg.invalidZipCode}
		/>
	);
}
