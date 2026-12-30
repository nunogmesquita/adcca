import {
	CheckboxField,
	Field,
	GenderField,
	IdDocumentFields,
	NifField,
	PhoneField,
	SelectField,
	ZipCodeField,
} from "@/components/form";
import { SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { formatSchoolYear } from "@/utils/schoolYear";
import { yesterdayIso } from "@/utils/validation";
import { type PersonFieldsProps, personGrid, personRow } from "./personFields";
import type { AthleteValues } from "./personValues";

/** An athlete's own data: read-only in a record's section, editable in its dialog and in a form. */
export function AthleteFields({
	value,
	onChange,
	documentOnFile,
	inDialog,
	forCoach = false,
}: PersonFieldsProps<AthleteValues>) {
	const editing = onChange !== undefined;
	const set = (patch: Partial<AthleteValues>) => onChange?.({ ...value, ...patch });
	const gender = genderKey(value.gender);
	return (
		<div className={personGrid(inDialog)}>
			<Field
				label={t("admin.shared.fieldLabels.name")}
				value={value.name}
				required
				editing={editing}
				onChange={(name) => set({ name })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.birthDate")}
				value={value.birthDate}
				type="date"
				required
				editing={editing}
				max={yesterdayIso()}
				onChange={(birthDate) => set({ birthDate })}
			/>
			<GenderField
				value={value.gender}
				required
				editing={editing}
				onChange={(next) => set({ gender: next })}
			/>
			<SelectField
				label={t("admin.shared.fieldLabels.schoolYear")}
				value={value.schoolYear}
				options={SCHOOL_YEAR_OPTIONS}
				nullable
				nullLabel={t("admin.athletes.form.noSchoolYear")}
				displayValue={formatSchoolYear(value.schoolYear)}
				editing={editing}
				onChange={(schoolYear) => set({ schoolYear })}
			/>
			<PhoneField value={value.phone} editing={editing} onChange={(phone) => set({ phone })} />
			{!forCoach && (
				<>
					<NifField value={value.nif} editing={editing} onChange={(nif) => set({ nif })} />
					<IdDocumentFields
						name="athlete-document"
						value={value}
						onChange={set}
						original={documentOnFile}
						editing={editing}
						typeClassName={personRow(inDialog)}
					/>
				</>
			)}
			<Field
				label={t("admin.shared.fieldLabels.address")}
				value={value.address}
				editing={editing}
				onChange={(address) => set({ address })}
				colSpan={2}
			/>
			<ZipCodeField
				value={value.zipCode}
				editing={editing}
				onChange={(zipCode) => set({ zipCode })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.city")}
				value={value.city}
				editing={editing}
				onChange={(city) => set({ city })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.height")}
				value={value.height}
				type="number"
				editing={editing}
				onChange={(height) => set({ height })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.weight")}
				value={value.weight}
				type="number"
				editing={editing}
				onChange={(weight) => set({ weight })}
			/>
			<CheckboxField
				label={t(`gendered.${gender}.caldinhasStudent`)}
				checked={value.isCaldinhasStudent}
				editing={editing}
				onChange={(isCaldinhasStudent) => set({ isCaldinhasStudent })}
			/>
			{/* It only matters for a discount, which coaches are not shown. */}
			{value.isEducatorChild !== undefined && !forCoach && (
				<CheckboxField
					label={t(`gendered.${gender}.educatorChild`)}
					checked={value.isEducatorChild}
					editing={editing}
					onChange={(isEducatorChild) => set({ isEducatorChild })}
				/>
			)}
			{value.imageConsent !== undefined && (
				<CheckboxField
					label={t("admin.athletes.form.imageConsent")}
					checked={value.imageConsent === true}
					editing={editing}
					onChange={(imageConsent) => set({ imageConsent })}
				/>
			)}
		</div>
	);
}
