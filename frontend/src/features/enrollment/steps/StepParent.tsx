import {
	FieldGroup,
	FormField,
	FormStep,
	IdDocumentFields,
	NavButtons,
	YesNoField,
} from "@/components/form";
import { DateInput } from "@/components/form/DateInput";
import { t } from "@/i18n";
import type { IdDocumentType, IdDocumentValue } from "@/utils/idDocuments";
import { normalizePhone, validateNif } from "@/utils/validation";

interface StepParentProps {
	name: string;
	setName: (v: string) => void;
	email: string;
	setEmail: (v: string) => void;
	phone: string;
	setPhone: (v: string) => void;
	nif: string;
	setNif: (v: string) => void;
	cc: string;
	setCc: (v: string) => void;
	ccValidity: string;
	setCcValidity: (v: string) => void;
	idDocumentType: IdDocumentType;
	setIdDocumentType: (v: IdDocumentType) => void;
	/** The document on file (renewal): an unchanged CC is not held to the check digit. */
	idDocumentOriginal?: IdDocumentValue | null;
	relation: string;
	setRelation: (v: string) => void;
	whatsApp: boolean | null;
	setWhatsApp: (v: boolean) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}

export function StepParent({
	name,
	setName,
	email,
	setEmail,
	phone,
	setPhone,
	nif,
	setNif,
	cc,
	setCc,
	ccValidity,
	setCcValidity,
	idDocumentType,
	setIdDocumentType,
	idDocumentOriginal,
	relation,
	setRelation,
	whatsApp,
	setWhatsApp,
	onBack,
	onNext,
}: Readonly<StepParentProps>) {
	const nifValid = !nif || validateNif(nif);
	const emailValid = !email || /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);
	const phoneValid = !phone || /^9\d{8}$/.test(phone);
	const canProceed =
		name.trim() &&
		email.trim() &&
		emailValid &&
		phone.trim() &&
		phoneValid &&
		relation &&
		whatsApp !== null;

	return (
		<FormStep title={t("enrollment.stepParent.title")}>
			<FieldGroup legend={t("enrollment.stepParent.groupContact")} className="sm:grid-cols-2">
				<FormField
					label={t("enrollment.stepParent.fullName")}
					missing={!name.trim()}
					className="sm:col-span-2"
				>
					{(control) => (
						<input
							{...control}
							type="text"
							autoComplete="name"
							value={name}
							onChange={(e) => setName(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField label={t("enrollment.stepParent.relation")} missing={!relation}>
					{(control) => (
						<select
							{...control}
							value={relation}
							onChange={(e) => setRelation(e.target.value)}
							className="form-input"
						>
							<option value="">{t("enrollment.stepParent.relationPlaceholder")}</option>
							<option value="pai">{t("enrollment.stepParent.relationFather")}</option>
							<option value="mae">{t("enrollment.stepParent.relationMother")}</option>
							<option value="tutor">{t("enrollment.stepParent.relationTutor")}</option>
							<option value="outro">{t("enrollment.stepParent.relationOther")}</option>
						</select>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepParent.phone")}
					hint={t("enrollment.hints.mobile")}
					missing={!phone.trim()}
					error={phoneValid ? null : t("enrollment.validation.invalidPhone")}
				>
					{(control) => (
						<input
							{...control}
							type="tel"
							inputMode="tel"
							autoComplete="tel-national"
							value={phone}
							onChange={(e) => setPhone(normalizePhone(e.target.value))}
							maxLength={17}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepParent.email")}
					hint={t("enrollment.hints.email")}
					missing={!email.trim()}
					error={emailValid ? null : t("enrollment.validation.invalidEmail")}
					className="sm:col-span-2"
				>
					{(control) => (
						<input
							{...control}
							type="email"
							inputMode="email"
							autoComplete="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupDocuments")} className="sm:grid-cols-2">
				<FormField
					label={t("enrollment.stepParent.nif")}
					optional
					hint={t("enrollment.hints.nif")}
					error={nifValid ? null : t("enrollment.validation.invalidNif")}
				>
					{(control) => (
						<input
							{...control}
							type="text"
							inputMode="numeric"
							value={nif}
							onChange={(e) => setNif(e.target.value.replace(/\D/g, ""))}
							maxLength={9}
							className="form-input"
						/>
					)}
				</FormField>
				<IdDocumentFields
					name="parent-document"
					type={idDocumentType}
					number={cc}
					onTypeChange={setIdDocumentType}
					onNumberChange={setCc}
					original={idDocumentOriginal}
					typeClassName="sm:col-span-2"
				/>
				<FormField label={t("components.idDocument.validityLabel")} optional>
					{(control) => (
						<DateInput
							{...control}
							value={ccValidity}
							onChange={(e) => setCcValidity(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
			</FieldGroup>

			<YesNoField
				question={t("enrollment.stepParent.whatsAppConsent")}
				name="whatsapp-consent"
				value={whatsApp}
				onChange={setWhatsApp}
			/>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />
		</FormStep>
	);
}
