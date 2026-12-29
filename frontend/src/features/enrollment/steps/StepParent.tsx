import {
	EmailField,
	Field,
	FieldGroup,
	FormStep,
	IdDocumentFields,
	NavButtons,
	NifField,
	PhoneField,
	SelectField,
	YesNoField,
} from "@/components/form";
import { RELATIONS } from "@/data/constants";
import { t } from "@/i18n";
import type { IdDocumentValue } from "@/utils/idDocuments";
import { validateEmail, validatePhone } from "@/utils/validation";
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
				<PhoneField
					value={value.phone}
					onChange={(phone) => onChange({ phone })}
					hint={t("enrollment.hints.mobile")}
					autoComplete="tel-national"
					required
				/>
				<EmailField
					value={value.email}
					onChange={(email) => onChange({ email })}
					hint={t("enrollment.hints.email")}
					autoComplete="email"
					required
					colSpan={2}
				/>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupDocuments")} className="sm:grid-cols-2">
				<NifField
					value={value.nif}
					onChange={(nif) => onChange({ nif })}
					hint={t("enrollment.hints.nif")}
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
