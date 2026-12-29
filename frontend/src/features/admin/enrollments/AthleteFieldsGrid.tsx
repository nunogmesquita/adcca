import {
	CheckboxField,
	Field,
	GenderField,
	IdDocumentFields,
	SelectField,
} from "@/components/form";
import { SCHOOL_YEARS } from "@/data/constants.ts";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import type { IdDocumentType, IdDocumentValue } from "@/utils/idDocuments";
import {
	validationMessages as msg,
	validateNif,
	validatePhone,
	yesterdayIso,
} from "@/utils/validation";

interface AthleteFieldsGridProps {
	athleteName: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	athletePhone: string;
	athleteNif: string;
	athleteCc: string;
	athleteIdDocumentType: IdDocumentType;
	/** The document on file: an unchanged CC is not held to the check digit. */
	athleteDocumentOnFile?: IdDocumentValue | null;
	athleteCcValidity: string;
	address: string;
	zipCode: string;
	city: string;
	height: string;
	weight: string;
	isCaldinhasStudent: boolean;
	/** Son or daughter of an educator of the Colégio; null until answered (a new athlete). */
	isEducatorChild?: boolean | null;
	editing?: boolean;
	/** Two columns at most, for the narrower edit dialog. */
	inDialog?: boolean;
	onAthleteName: (v: string) => void;
	onBirthDate: (v: string) => void;
	onGender: (v: string) => void;
	onSchoolYear: (v: string) => void;
	onAthletePhone: (v: string) => void;
	onAthleteNif: (v: string) => void;
	onAthleteCc: (v: string) => void;
	onAthleteIdDocumentType: (v: IdDocumentType) => void;
	onAthleteCcValidity: (v: string) => void;
	onAddress: (v: string) => void;
	onZipCode: (v: string) => void;
	onCity: (v: string) => void;
	onHeight: (v: string) => void;
	onWeight: (v: string) => void;
	onIsCaldinhasStudent: (v: boolean) => void;
	onIsEducatorChild?: (v: boolean) => void;
}

export function AthleteFieldsGrid({
	athleteName,
	birthDate,
	gender,
	schoolYear,
	athletePhone,
	athleteNif,
	athleteCc,
	athleteIdDocumentType,
	athleteDocumentOnFile,
	athleteCcValidity,
	address,
	zipCode,
	city,
	height,
	weight,
	isCaldinhasStudent,
	isEducatorChild,
	editing,
	inDialog = false,
	onAthleteName,
	onBirthDate,
	onGender,
	onSchoolYear,
	onAthletePhone,
	onAthleteNif,
	onAthleteCc,
	onAthleteIdDocumentType,
	onAthleteCcValidity,
	onAddress,
	onZipCode,
	onCity,
	onHeight,
	onWeight,
	onIsCaldinhasStudent,
	onIsEducatorChild,
}: Readonly<AthleteFieldsGridProps>) {
	return (
		<div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${inDialog ? "" : "lg:grid-cols-3"}`}>
			<Field
				label={t("admin.shared.fieldLabels.name")}
				value={athleteName}
				editing={editing}
				onChange={onAthleteName}
				required
			/>
			<Field
				label={t("admin.shared.fieldLabels.birthDate")}
				value={birthDate}
				type="date"
				editing={editing}
				max={yesterdayIso()}
				onChange={onBirthDate}
				required
			/>
			<GenderField value={gender} editing={editing} onChange={onGender} required />
			<SelectField
				label={t("admin.shared.fieldLabels.schoolYear")}
				value={schoolYear}
				options={SCHOOL_YEARS.map((sy) => ({ value: sy.key, label: sy.label }))}
				editing={editing}
				onChange={onSchoolYear}
				placeholder={t("admin.shared.fieldLabels.selectPlaceholder")}
			/>
			<Field
				label={t("admin.shared.fieldLabels.phone")}
				value={athletePhone}
				editing={editing}
				onChange={onAthletePhone}
				maxLength={9}
				digitsOnly
				validate={validatePhone}
				errorMessage={msg.invalidPhone}
			/>
			<Field
				label={t("admin.shared.fieldLabels.nif")}
				value={athleteNif}
				editing={editing}
				onChange={onAthleteNif}
				maxLength={9}
				digitsOnly
				validate={validateNif}
				errorMessage={msg.invalidNif}
			/>
			<IdDocumentFields
				name="athlete-document"
				type={athleteIdDocumentType}
				number={athleteCc}
				onTypeChange={onAthleteIdDocumentType}
				onNumberChange={onAthleteCc}
				original={athleteDocumentOnFile}
				editing={editing}
				typeClassName={inDialog ? "sm:col-span-2" : "sm:col-span-2 lg:col-span-3"}
			/>
			<Field
				label={t("components.idDocument.validityLabel")}
				value={athleteCcValidity}
				type="date"
				editing={editing}
				onChange={onAthleteCcValidity}
			/>
			<Field
				label={t("admin.shared.fieldLabels.address")}
				value={address}
				editing={editing}
				onChange={onAddress}
				colSpan={2}
			/>
			<Field
				label={t("admin.shared.fieldLabels.zipCodeAlt")}
				value={zipCode}
				editing={editing}
				onChange={onZipCode}
				zipCode
			/>
			<Field
				label={t("admin.shared.fieldLabels.city")}
				value={city}
				editing={editing}
				onChange={onCity}
			/>
			<Field
				label={t("admin.shared.fieldLabels.height")}
				value={height}
				type="number"
				editing={editing}
				onChange={onHeight}
			/>
			<Field
				label={t("admin.shared.fieldLabels.weight")}
				value={weight}
				type="number"
				editing={editing}
				onChange={onWeight}
			/>
			<CheckboxField
				label={t(`gendered.${genderKey(gender)}.caldinhasStudent`)}
				checked={isCaldinhasStudent}
				editing={editing}
				onChange={onIsCaldinhasStudent}
			/>
			{onIsEducatorChild && (
				<CheckboxField
					label={t(`gendered.${genderKey(gender)}.educatorChild`)}
					checked={isEducatorChild === true}
					editing={editing}
					onChange={onIsEducatorChild}
				/>
			)}
		</div>
	);
}
