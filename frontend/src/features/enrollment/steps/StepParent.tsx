import {
	Field,
	FieldGroup,
	FormStep,
	IdDocumentFields,
	NavButtons,
	SelectField,
	YesNoField,
} from "@/components/form";
import { RELATIONS } from "@/data/constants";
import { t } from "@/i18n";
import type { IdDocumentValue } from "@/utils/idDocuments";
import { normalizePhone, validateEmail, validateNif, validatePhone } from "@/utils/validation";
import type { ParentAnswers } from "../enrollmentAnswers";

const RELATION_OPTIONS = RELATIONS.map((r) => ({ value: r.key, label: r.label }));

interface StepParentProps {
	value: ParentAnswers;
	onChange: (change: Partial<ParentAnswers>) => void;
	/** The document on file (renewal): an unchanged CC is not held to the check digit. */
	documentOnFile: IdDocumentValue | null;
	onBack: () => void;
	onNext: () => void;
}

export function StepParent({
	value,
	onChange,
	documentOnFile,
	onBack,
	onNext,
}: Readonly<StepParentProps>) {
	const canProceed =
		value.name.trim() !== "" &&
		validateEmail(value.email) &&
		validatePhone(value.phone) &&
		value.relation !== "" &&
		value.whatsApp !== null;

	return (
		<FormStep title={t("enrollment.stepParent.title")}>
			<FieldGroup legend={t("enrollment.stepParent.groupContact")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepParent.fullName")}
					value={value.name}
					onChange={(name) => onChange({ name })}
					autoComplete="name"
					required
					colSpan={2}
				/>
				<SelectField
					label={t("enrollment.stepParent.relation")}
					value={value.relation}
					onChange={(relation) => onChange({ relation })}
					options={RELATION_OPTIONS}
					placeholder={t("common.select")}
					required
				/>
				<Field
					label={t("enrollment.stepParent.phone")}
					type="tel"
					value={value.phone}
					onChange={(phone) => onChange({ phone })}
					inputFilter={normalizePhone}
					hint={t("enrollment.hints.mobile")}
					validate={validatePhone}
					errorMessage={t("enrollment.validation.invalidPhone")}
					maxLength={17}
					autoComplete="tel-national"
					required
				/>
				<Field
					label={t("enrollment.stepParent.email")}
					type="email"
					value={value.email}
					onChange={(email) => onChange({ email })}
					hint={t("enrollment.hints.email")}
					validate={validateEmail}
					errorMessage={t("enrollment.validation.invalidEmail")}
					autoComplete="email"
					required
					colSpan={2}
				/>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupDocuments")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepParent.nif")}
					value={value.nif}
					onChange={(nif) => onChange({ nif })}
					hint={t("enrollment.hints.nif")}
					validate={validateNif}
					errorMessage={t("enrollment.validation.invalidNif")}
					digitsOnly
					maxLength={9}
				/>
				<IdDocumentFields
					name="parent-document"
					type={value.idDocumentType}
					number={value.cc}
					onTypeChange={(idDocumentType) => onChange({ idDocumentType })}
					onNumberChange={(cc) => onChange({ cc })}
					original={documentOnFile}
					typeClassName="sm:col-span-2"
				/>
				<Field
					label={t("components.idDocument.validityLabel")}
					type="date"
					value={value.ccValidity}
					onChange={(ccValidity) => onChange({ ccValidity })}
				/>
			</FieldGroup>

			<YesNoField
				question={t("enrollment.stepParent.whatsAppConsent")}
				name="whatsapp-consent"
				value={value.whatsApp}
				onChange={(whatsApp) => onChange({ whatsApp })}
			/>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
