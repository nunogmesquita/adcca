import type { TptdGrade, UefaGrade } from "@/api/coaches";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { Field } from "./Field";
import { SelectField } from "./SelectField";

export interface CoachLicenseValue {
	tptdNumber: string;
	tptdGrade: TptdGrade | "";
	tptdValidity: string;
	uefaGrade: UefaGrade | "";
}

interface CoachLicenseFieldsProps {
	value: CoachLicenseValue;
	onChange: (value: CoachLicenseValue) => void;
	/** Read-only when false. */
	editing?: boolean;
}

const GRADES: UefaGrade[] = ["C", "B", "A", "PRO"];
const TPTD_GRADES: TptdGrade[] = ["GRAU_I", "GRAU_II", "GRAU_III", "GRAU_IV"];

export function tptdGradeLabel(grade: TptdGrade): string {
	switch (grade) {
		case "GRAU_I":
			return t("coach.license.tptdGrades.GRAU_I");
		case "GRAU_II":
			return t("coach.license.tptdGrades.GRAU_II");
		case "GRAU_III":
			return t("coach.license.tptdGrades.GRAU_III");
		default:
			return t("coach.license.tptdGrades.GRAU_IV");
	}
}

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
 * A coach's two coaching licences: the TPTD (cédula de treinador), with its number, grade and
 * validity, and the UEFA licence, with its grade. Either may be missing.
 */
export function CoachLicenseFields({
	value,
	onChange,
	editing = true,
}: Readonly<CoachLicenseFieldsProps>) {
	// ISO dates compare as text; a TPTD is still valid on its last day.
	const expired = Boolean(value.tptdValidity) && value.tptdValidity < todayIso();

	return (
		<div className="space-y-5">
			<div>
				<h3 className="text-label mb-2 flex items-center gap-2 text-on-surface-variant">
					{t("coach.license.tptd")}
					{expired && <Badge variant="red">{t("coach.license.expired")}</Badge>}
				</h3>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field
						label={t("coach.license.tptdNumber")}
						value={value.tptdNumber}
						editing={editing}
						maxLength={30}
						onChange={(tptdNumber) => onChange({ ...value, tptdNumber })}
					/>
					<SelectField
						label={t("coach.license.tptdGrade")}
						value={value.tptdGrade}
						editing={editing}
						nullable
						nullLabel="—"
						options={TPTD_GRADES.map((grade) => ({ value: grade, label: tptdGradeLabel(grade) }))}
						displayValue={value.tptdGrade ? tptdGradeLabel(value.tptdGrade) : ""}
						onChange={(tptdGrade) => onChange({ ...value, tptdGrade: tptdGrade as TptdGrade | "" })}
					/>
					<Field
						label={t("coach.license.tptdValidity")}
						type="date"
						value={value.tptdValidity}
						editing={editing}
						onChange={(tptdValidity) => onChange({ ...value, tptdValidity })}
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
				</div>
			</div>
		</div>
	);
}
