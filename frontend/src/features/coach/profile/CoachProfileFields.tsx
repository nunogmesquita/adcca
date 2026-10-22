import { coachDocumentSource } from "@/api/coachProfile";
import type { DocumentInfo, DocumentType } from "@/api/documents";
import { DocumentUpload } from "@/components/DocumentUpload";
import { CoachLicenseFields, Field } from "@/components/form";
import { MultiSelectChips } from "@/components/ui";
import { t } from "@/i18n";
import {
	IBAN_MAX_LENGTH,
	isValidPtIban,
	validateCc,
	validateNif,
	validatePhone,
} from "@/utils/validation";
import type { CoachProfileFormValue } from "./profileForm";

interface FieldsProps {
	value: CoachProfileFormValue;
	onChange: (value: CoachProfileFormValue) => void;
}

/** Names, birth date, contact and identity: what the club needs to know about the person. */
export function PersonalFields({
	value,
	onChange,
	email,
}: Readonly<FieldsProps & { email: string | null }>) {
	const set = (patch: Partial<CoachProfileFormValue>) => onChange({ ...value, ...patch });

	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<Field
				label={t("coach.profile.fullName")}
				value={value.fullName}
				required
				maxLength={255}
				autoComplete="name"
				onChange={(fullName) => set({ fullName })}
			/>
			<Field
				label={t("coach.profile.birthDate")}
				type="date"
				required
				value={value.birthDate}
				onChange={(birthDate) => set({ birthDate })}
			/>
			<Field
				label={t("coach.profile.phone")}
				required
				value={value.phone}
				digitsOnly
				maxLength={9}
				autoComplete="tel-national"
				validate={validatePhone}
				errorMessage={t("coach.profile.errors.phone")}
				onChange={(phone) => set({ phone })}
			/>
			<Field
				label={t("coach.profile.nif")}
				value={value.nif}
				digitsOnly
				maxLength={9}
				validate={validateNif}
				errorMessage={t("coach.profile.errors.nif")}
				onChange={(nif) => set({ nif })}
			/>
			<Field
				label={t("coach.profile.cc")}
				value={value.cc}
				maxLength={14}
				validate={validateCc}
				errorMessage={t("coach.profile.errors.cc")}
				onChange={(cc) => set({ cc })}
			/>
			<Field
				label={t("coach.profile.ccValidity")}
				type="date"
				value={value.ccValidity}
				onChange={(ccValidity) => set({ ccValidity })}
			/>
			<Field
				label={t("coach.profile.iban")}
				value={value.iban}
				maxLength={IBAN_MAX_LENGTH}
				validate={isValidPtIban}
				errorMessage={t("coach.profile.errors.iban")}
				onChange={(iban) => set({ iban })}
			/>
			<div>
				<p className="text-label mb-1 text-on-surface-variant">{t("coach.profile.email")}</p>
				<p className="text-body-md py-2.5 text-on-surface">{email || "—"}</p>
			</div>
		</div>
	);
}

/** The sports the coach trains and their coaching licence. */
export function QualificationFields({
	value,
	onChange,
	availableSports,
}: Readonly<FieldsProps & { availableSports: string[] }>) {
	return (
		<div className="space-y-6">
			<div>
				<h3 className="text-label mb-2 text-on-surface-variant">
					{t("coach.profile.sectionSports")}
				</h3>
				{availableSports.length === 0 ? (
					<p className="text-sm text-text-light">{t("coach.profile.noSports")}</p>
				) : (
					<MultiSelectChips
						options={availableSports}
						selected={value.sports}
						onChange={(sports) => onChange({ ...value, sports })}
					/>
				)}
			</div>
			<CoachLicenseFields
				value={{
					tptdNumber: value.tptdNumber,
					tptdValidUntil: value.tptdValidUntil,
					uefaGrade: value.uefaGrade,
					uefaValidUntil: value.uefaValidUntil,
				}}
				onChange={(license) => onChange({ ...value, ...license })}
			/>
		</div>
	);
}

const SLOTS: { docType: DocumentType; label: () => string }[] = [
	{ docType: "PHOTO", label: () => t("coach.profile.documents.photo") },
	{ docType: "CITIZEN_CARD", label: () => t("coach.profile.documents.citizenCard") },
	{ docType: "TPTD_CERTIFICATE", label: () => t("coach.profile.documents.tptdCertificate") },
	{ docType: "UEFA_LICENSE", label: () => t("coach.profile.documents.uefaLicense") },
	{ docType: "CRIMINAL_RECORD", label: () => t("coach.profile.documents.criminalRecord") },
];

/** The coach's photo and documents. They can replace a file, never delete one. */
export function CoachDocuments({
	coachId,
	documents,
	onUploaded,
}: Readonly<{
	coachId: string;
	documents: DocumentInfo[];
	/** Called after a file is saved, so the page can reload what it shows. */
	onUploaded: () => void;
}>) {
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
			{SLOTS.map(({ docType, label }) => (
				<DocumentUpload
					key={docType}
					entityType="COACH"
					entityId={coachId}
					docType={docType}
					label={label()}
					source={coachDocumentSource}
					currentDocument={documents.find((d) => d.docType === docType)}
					onUploadComplete={() => onUploaded()}
				/>
			))}
		</div>
	);
}
