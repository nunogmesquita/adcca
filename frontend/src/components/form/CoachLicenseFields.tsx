import type { LicenseLevel } from "@/api/coaches";
import { t } from "@/i18n";
import { Field } from "./Field";
import { SelectField } from "./SelectField";

export interface CoachLicenseValue {
	licenseNumber: string;
	licenseLevel: LicenseLevel | "";
	licenseValidUntil: string;
}

interface CoachLicenseFieldsProps {
	value: CoachLicenseValue;
	onChange: (value: CoachLicenseValue) => void;
	/** Read-only when false. */
	editing?: boolean;
}

const LEVELS: LicenseLevel[] = ["GRAU_I", "GRAU_II", "GRAU_III", "GRAU_IV"];

export function licenseLevelLabel(level: LicenseLevel): string {
	switch (level) {
		case "GRAU_I":
			return t("coach.license.levels.GRAU_I");
		case "GRAU_II":
			return t("coach.license.levels.GRAU_II");
		case "GRAU_III":
			return t("coach.license.levels.GRAU_III");
		default:
			return t("coach.license.levels.GRAU_IV");
	}
}

/** A coach's coaching licence: its number, grade and the day it runs out. */
export function CoachLicenseFields({
	value,
	onChange,
	editing = true,
}: Readonly<CoachLicenseFieldsProps>) {
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			<Field
				label={t("coach.license.number")}
				value={value.licenseNumber}
				editing={editing}
				maxLength={30}
				onChange={(licenseNumber) => onChange({ ...value, licenseNumber })}
			/>
			<SelectField
				label={t("coach.license.level")}
				value={value.licenseLevel}
				editing={editing}
				nullable
				nullLabel="—"
				options={LEVELS.map((level) => ({ value: level, label: licenseLevelLabel(level) }))}
				displayValue={value.licenseLevel ? licenseLevelLabel(value.licenseLevel) : ""}
				onChange={(licenseLevel) =>
					onChange({ ...value, licenseLevel: licenseLevel as LicenseLevel | "" })
				}
			/>
			<Field
				label={t("coach.license.validUntil")}
				type="date"
				value={value.licenseValidUntil}
				editing={editing}
				onChange={(licenseValidUntil) => onChange({ ...value, licenseValidUntil })}
			/>
		</div>
	);
}
