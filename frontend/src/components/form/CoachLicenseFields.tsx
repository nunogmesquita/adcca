import type { UefaGrade } from "@/api/coaches";
import { t } from "@/i18n";
import { Field } from "./Field";
import { SelectField } from "./SelectField";

export interface CoachLicenseValue {
	tptdNumber: string;
	tptdValidUntil: string;
	uefaGrade: UefaGrade | "";
	uefaValidUntil: string;
}

interface CoachLicenseFieldsProps {
	value: CoachLicenseValue;
	onChange: (value: CoachLicenseValue) => void;
	/** Read-only when false. */
	editing?: boolean;
}

const GRADES: UefaGrade[] = ["C", "B", "A", "PRO"];

export function uefaGradeLabel(grade: UefaGrade): string {
	switch (grade) {
		case "C":
			return t("coach.license.grades.C");
		case "B":
			return t("coach.license.grades.B");
		case "A":
			return t("coach.license.grades.A");
		default:
			return t("coach.license.grades.PRO");
	}
}

/**
 * A coach's two coaching licences: the TPTD (cédula de treinador), with its number and the day it
 * runs out, and the UEFA licence, with its grade and the day it runs out. Either may be missing.
 */
export function CoachLicenseFields({
	value,
	onChange,
	editing = true,
}: Readonly<CoachLicenseFieldsProps>) {
	return (
		<div className="space-y-5">
			<div>
				<h3 className="text-label mb-2 text-on-surface-variant">{t("coach.license.tptd")}</h3>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field
						label={t("coach.license.tptdNumber")}
						value={value.tptdNumber}
						editing={editing}
						maxLength={30}
						onChange={(tptdNumber) => onChange({ ...value, tptdNumber })}
					/>
					<Field
						label={t("coach.license.validUntil")}
						type="date"
						value={value.tptdValidUntil}
						editing={editing}
						onChange={(tptdValidUntil) => onChange({ ...value, tptdValidUntil })}
					/>
				</div>
			</div>
			<div>
				<h3 className="text-label mb-2 text-on-surface-variant">{t("coach.license.uefa")}</h3>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<SelectField
						label={t("coach.license.uefaGrade")}
						value={value.uefaGrade}
						editing={editing}
						nullable
						nullLabel="—"
						options={GRADES.map((grade) => ({ value: grade, label: uefaGradeLabel(grade) }))}
						displayValue={value.uefaGrade ? uefaGradeLabel(value.uefaGrade) : ""}
						onChange={(uefaGrade) => onChange({ ...value, uefaGrade: uefaGrade as UefaGrade | "" })}
					/>
					<Field
						label={t("coach.license.validUntil")}
						type="date"
						value={value.uefaValidUntil}
						editing={editing}
						onChange={(uefaValidUntil) => onChange({ ...value, uefaValidUntil })}
					/>
				</div>
			</div>
		</div>
	);
}
