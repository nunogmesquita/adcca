import type { UpdateAthleteRequest } from "@/api/athletes";
import {
	CcValidityWarning,
	CheckboxField,
	Field,
	IdDocumentFields,
	SelectField,
} from "@/components/form";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import type { IdDocumentValue } from "@/utils/idDocuments";
import { formatSchoolYear } from "@/utils/schoolYear";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
	yesterdayIso,
} from "@/utils/validation";

const SCHOOL_YEAR_OPTIONS = [
	{ value: "VERDES", label: t("data.schoolYears.VERDES") },
	{ value: "LARANJAS", label: t("data.schoolYears.LARANJAS") },
	{ value: "AMARELOS", label: t("data.schoolYears.AMARELOS") },
	{ value: "AZUIS", label: t("data.schoolYears.AZUIS") },
	{ value: "VERMELHOS", label: t("data.schoolYears.VERMELHOS") },
	{ value: "ANO_1", label: t("data.schoolYears.ANO_1") },
	{ value: "ANO_2", label: t("data.schoolYears.ANO_2") },
	{ value: "ANO_3", label: t("data.schoolYears.ANO_3") },
	{ value: "ANO_4", label: t("data.schoolYears.ANO_4") },
	{ value: "ANO_5", label: t("data.schoolYears.ANO_5") },
	{ value: "ANO_6", label: t("data.schoolYears.ANO_6") },
	{ value: "ANO_7", label: t("data.schoolYears.ANO_7") },
	{ value: "ANO_8", label: t("data.schoolYears.ANO_8") },
	{ value: "ANO_9", label: t("data.schoolYears.ANO_9") },
	{ value: "ANO_10", label: t("data.schoolYears.ANO_10") },
	{ value: "ANO_11", label: t("data.schoolYears.ANO_11") },
	{ value: "ANO_12", label: t("data.schoolYears.ANO_12") },
	{ value: "ANO_FAC_1", label: t("data.schoolYears.ANO_FAC_1") },
];

interface AthleteFieldsProps {
	form: UpdateAthleteRequest;
	editing: boolean;
	onChange: (form: UpdateAthleteRequest) => void;
	/** Leaves out what coaches are not shown, instead of listing it as blank: NIF, CC and discounts. */
	forCoach?: boolean;
	/** Two columns at most, for the narrower edit dialog. */
	inDialog?: boolean;
	/** The document on file: an unchanged CC is not held to the check digit. */
	documentOnFile?: IdDocumentValue | null;
	/**
	 * Whether the image consent can be set: it is kept on the latest enrolment, so not before the
	 * first one. The box shows only when the form carries the consent (an existing record).
	 */
}

function gridClass(inDialog: boolean | undefined): string {
	return inDialog
		? "grid grid-cols-1 gap-4 sm:grid-cols-2"
		: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";
}

const EMPTY_PARENT: NonNullable<UpdateAthleteRequest["parent"]> = {
	name: "",
	email: "",
	phone: null,
	nif: null,
	cc: null,
	ccValidity: null,
	relation: "PAI",
	whatsAppConsent: false,
};

/** The athlete's own data: read-only in the record's section, editable in its dialog. */
export function AthletePersonalFields({
	form,
	editing,
	onChange,
	forCoach = false,
	inDialog,
	documentOnFile,
}: Readonly<AthleteFieldsProps>) {
	function set(patch: Partial<UpdateAthleteRequest>) {
		onChange({ ...form, ...patch });
	}
	return (
		<div className={gridClass(inDialog)}>
			<Field
				label={t("admin.shared.fieldLabels.name")}
				value={form.name}
				required
				editing={editing}
				onChange={(v) => set({ name: v })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.birthDate")}
				value={form.birthDate}
				type="date"
				required
				editing={editing}
				max={yesterdayIso()}
				onChange={(v) => set({ birthDate: v })}
			/>
			<SelectField
				label={t("admin.shared.fieldLabels.gender")}
				value={form.gender}
				options={[
					{ value: "M", label: t("data.genders.M") },
					{ value: "F", label: t("data.genders.F") },
				]}
				required
				editing={editing}
				onChange={(v) => set({ gender: v })}
			/>
			<SelectField
				label={t("admin.shared.fieldLabels.schoolYear")}
				value={form.schoolYear ?? ""}
				options={SCHOOL_YEAR_OPTIONS}
				nullable
				nullLabel={t("admin.athletes.form.noSchoolYear")}
				displayValue={formatSchoolYear(form.schoolYear)}
				editing={editing}
				onChange={(v) => set({ schoolYear: v || null })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.phone")}
				value={form.phone ?? ""}
				editing={editing}
				onChange={(v) => set({ phone: v || null })}
				maxLength={9}
				digitsOnly
				validate={validatePhone}
				errorMessage={msg.invalidPhone}
			/>
			{!forCoach && (
				<>
					<Field
						label={t("admin.shared.fieldLabels.nif")}
						value={form.nif ?? ""}
						editing={editing}
						onChange={(v) => set({ nif: v || null })}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<IdDocumentFields
						name="athlete-document"
						type={form.idDocumentType ?? "CITIZEN_CARD"}
						number={form.cc ?? ""}
						onTypeChange={(idDocumentType) => set({ idDocumentType })}
						onNumberChange={(v) => set({ cc: v || null })}
						original={documentOnFile}
						editing={editing}
						typeClassName="sm:col-span-2"
					/>
					<div>
						<Field
							label={t("components.idDocument.validityLabel")}
							value={form.ccValidity ?? ""}
							type="date"
							editing={editing}
							onChange={(v) => set({ ccValidity: v || null })}
						/>
						{editing && <CcValidityWarning ccValidity={form.ccValidity} />}
					</div>
				</>
			)}
			<Field
				label={t("admin.shared.fieldLabels.address")}
				value={form.address ?? ""}
				editing={editing}
				onChange={(v) => set({ address: v || null })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.zipCode")}
				value={form.zipCode ?? ""}
				editing={editing}
				onChange={(v) => set({ zipCode: v || null })}
				zipCode
				validate={validateZipCode}
				errorMessage={msg.invalidZipCode}
			/>
			<Field
				label={t("admin.shared.fieldLabels.city")}
				value={form.city ?? ""}
				editing={editing}
				onChange={(v) => set({ city: v || null })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.height")}
				value={form.height != null ? String(form.height) : ""}
				type="number"
				editing={editing}
				onChange={(v) => set({ height: v ? Number(v) : null })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.weight")}
				value={form.weight != null ? String(form.weight) : ""}
				type="number"
				editing={editing}
				onChange={(v) => set({ weight: v ? Number(v) : null })}
			/>
			<CheckboxField
				label={t(`gendered.${genderKey(form.gender)}.caldinhasStudent`)}
				checked={form.isCaldinhasStudent}
				editing={editing}
				onChange={(v) => set({ isCaldinhasStudent: v })}
			/>
			{/* It only matters for a discount, which coaches are not shown. */}
			{!forCoach && (
				<CheckboxField
					label={t(`gendered.${genderKey(form.gender)}.educatorChild`)}
					checked={form.isEducatorChild === true}
					editing={editing}
					onChange={(v) => set({ isEducatorChild: v })}
				/>
			)}
			{form.imageConsent !== undefined && (
				<CheckboxField
					label={t("admin.athletes.form.imageConsent")}
					checked={form.imageConsent === true}
					editing={editing}
					onChange={(v) => set({ imageConsent: v })}
				/>
			)}
		</div>
	);
}

/** The guardian's data as kept on the athlete: read-only in its section, editable in its dialog. */
export function AthleteGuardianFields({
	form,
	editing,
	onChange,
	forCoach = false,
	inDialog,
	documentOnFile,
}: Readonly<AthleteFieldsProps>) {
	const parent = form.parent ?? EMPTY_PARENT;
	function setParent(patch: Partial<UpdateAthleteRequest["parent"]>) {
		onChange({ ...form, parent: { ...parent, ...patch } });
	}
	return (
		<div className={gridClass(inDialog)}>
			<Field
				label={t("admin.shared.fieldLabels.name")}
				value={parent.name}
				required
				editing={editing}
				onChange={(v) => setParent({ name: v })}
			/>
			<Field
				label={t("admin.shared.fieldLabels.email")}
				value={parent.email}
				type="email"
				required
				editing={editing}
				onChange={(v) => setParent({ email: v })}
				validate={validateEmail}
				errorMessage={msg.invalidEmail}
			/>
			<Field
				label={t("admin.shared.fieldLabels.phone")}
				value={parent.phone ?? ""}
				editing={editing}
				onChange={(v) => setParent({ phone: v })}
				maxLength={9}
				digitsOnly
				validate={validatePhone}
				errorMessage={msg.invalidPhone}
			/>
			{!forCoach && (
				<>
					<Field
						label={t("admin.shared.fieldLabels.nif")}
						value={parent.nif ?? ""}
						editing={editing}
						onChange={(v) => setParent({ nif: v || null })}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<IdDocumentFields
						name="guardian-document"
						type={parent.idDocumentType ?? "CITIZEN_CARD"}
						number={parent.cc ?? ""}
						onTypeChange={(idDocumentType) => setParent({ idDocumentType })}
						onNumberChange={(v) => setParent({ cc: v || null })}
						original={documentOnFile}
						editing={editing}
						typeClassName="sm:col-span-2"
					/>
					<Field
						label={t("components.idDocument.validityLabel")}
						value={parent.ccValidity ?? ""}
						type="date"
						editing={editing}
						onChange={(v) => setParent({ ccValidity: v || null })}
					/>
				</>
			)}
			<SelectField
				label={t("admin.shared.fieldLabels.relation")}
				value={parent.relation}
				options={[
					{ value: "PAI", label: t("data.relations.PAI") },
					{ value: "MAE", label: t("data.relations.MAE") },
					{ value: "TUTOR", label: t("data.relations.TUTOR") },
					{ value: "OUTRO", label: t("data.relations.OUTRO") },
				]}
				required
				editing={editing}
				onChange={(v) => setParent({ relation: v })}
			/>
			<CheckboxField
				label={t("admin.athletes.form.whatsAppConsent")}
				checked={parent.whatsAppConsent}
				editing={editing}
				onChange={(v) => setParent({ whatsAppConsent: v })}
			/>
		</div>
	);
}
