import { useState } from "react";
import { coachDocumentSource } from "@/api/coachProfile";
import type { DocumentInfo, DocumentType } from "@/api/documents";
import { DocumentUpload } from "@/components/DocumentUpload";
import {
	CoachDetailsFields,
	CoachLicenseFields,
	DropLicencesDialog,
	Field,
} from "@/components/form";
import { GenderField } from "@/components/form/GenderField";
import { EmptyState, MultiSelectChips } from "@/components/ui";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { hasLicences, LICENCE_DOCUMENTS, SECURITY_DOCUMENTS } from "@/utils/sportRules";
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
	/** False shows the saved values as text, in the profile's sections; true is the edit dialog. */
	editing?: boolean;
}

/** Names, birth date, contact and identity: what the club needs to know about the person. */
export function PersonalFields({
	value,
	onChange,
	email,
	editing = true,
}: Readonly<FieldsProps & { email: string | null }>) {
	const set = (patch: Partial<CoachProfileFormValue>) => onChange({ ...value, ...patch });

	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<Field
				editing={editing}
				label={t("coach.profile.fullName")}
				value={value.fullName}
				required
				maxLength={255}
				autoComplete="name"
				onChange={(fullName) => set({ fullName })}
			/>
			<Field
				editing={editing}
				label={t("coach.profile.birthDate")}
				type="date"
				required
				value={value.birthDate}
				onChange={(birthDate) => set({ birthDate })}
			/>
			<GenderField editing={editing} value={value.gender} onChange={(gender) => set({ gender })} />
			<Field
				editing={editing}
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
				editing={editing}
				label={t("coach.profile.nif")}
				value={value.nif}
				digitsOnly
				maxLength={9}
				validate={validateNif}
				errorMessage={t("coach.profile.errors.nif")}
				onChange={(nif) => set({ nif })}
			/>
			<Field
				editing={editing}
				label={t("coach.profile.cc")}
				value={value.cc}
				maxLength={14}
				validate={validateCc}
				errorMessage={t("coach.profile.errors.cc")}
				onChange={(cc) => set({ cc })}
			/>
			<Field
				editing={editing}
				label={t("coach.profile.ccValidity")}
				type="date"
				value={value.ccValidity}
				onChange={(ccValidity) => set({ ccValidity })}
			/>
			<Field
				editing={editing}
				label={t("coach.profile.iban")}
				value={value.iban}
				maxLength={IBAN_MAX_LENGTH}
				validate={isValidPtIban}
				errorMessage={t("coach.profile.errors.iban")}
				onChange={(iban) => set({ iban })}
			/>
			<CoachDetailsFields
				editing={editing}
				value={{
					address: value.address,
					postalCode: value.postalCode,
					city: value.city,
					profession: value.profession,
				}}
				onChange={set}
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
	licenceDocuments = false,
	editing = true,
}: Readonly<
	FieldsProps & {
		availableSports: string[];
		/** Whether the coach has uploaded a licence document, which Futsal removal deletes. */
		licenceDocuments?: boolean;
	}
>) {
	const [dropping, setDropping] = useState<string[] | null>(null);

	function changeSports(sports: string[]) {
		const losesLicences = hasLicences("COACH", value.sports) && !hasLicences("COACH", sports);
		const hasData =
			licenceDocuments ||
			Boolean(value.tptdNumber || value.tptdGrade || value.tptdValidity || value.uefaGrade);
		if (losesLicences && hasData) setDropping(sports);
		else onChange({ ...value, sports });
	}

	return (
		<div className="space-y-6">
			<div>
				<h3 className="text-label mb-2 text-on-surface-variant">
					{t("coach.profile.sectionSports")}
				</h3>
				{!editing ? (
					value.sports.length === 0 ? (
						<EmptyState variant="section" message={t("coach.profile.noSports")} />
					) : (
						<p className="text-body-md text-on-surface">{value.sports.join(", ")}</p>
					)
				) : availableSports.length === 0 ? (
					<EmptyState variant="section" message={t("coach.profile.noSports")} />
				) : (
					<MultiSelectChips
						options={availableSports}
						selected={value.sports}
						onChange={changeSports}
					/>
				)}
			</div>
			{hasLicences("COACH", value.sports) && (
				<CoachLicenseFields
					editing={editing}
					value={{
						tptdNumber: value.tptdNumber,
						tptdGrade: value.tptdGrade,
						tptdValidity: value.tptdValidity,
						uefaGrade: value.uefaGrade,
					}}
					onChange={(license) => onChange({ ...value, ...license })}
				/>
			)}
			<DropLicencesDialog
				open={dropping !== null}
				onConfirm={() => {
					onChange({
						...value,
						sports: dropping ?? value.sports,
						tptdNumber: "",
						tptdGrade: "",
						tptdValidity: "",
						uefaGrade: "",
					});
					setDropping(null);
				}}
				onCancel={() => setDropping(null)}
			/>
		</div>
	);
}

const SLOTS: { docType: DocumentType; label: () => string }[] = [
	{ docType: "PHOTO", label: () => t("coach.profile.documents.photo") },
	{ docType: "CITIZEN_CARD", label: () => t("coach.profile.documents.citizenCard") },
	{ docType: "TPTD_CERTIFICATE", label: () => t("coach.profile.documents.tptdCertificate") },
	{ docType: "UEFA_LICENSE", label: () => t("coach.profile.documents.uefaLicense") },
	{ docType: "LINK_DECLARATION", label: () => t("coach.profile.documents.linkDeclaration") },
	{ docType: "SBV_DIPLOMA", label: () => t("coach.profile.documents.sbvDiploma") },
	{ docType: "SECURITY_COURSE", label: () => t("coach.profile.documents.securityCourse") },
	{ docType: "CRIMINAL_RECORD", label: () => t("coach.profile.documents.criminalRecord") },
];

/** The coach's photo and documents. They can replace a file, never delete one. */
export function CoachDocuments({
	coachId,
	documents,
	licences,
	criminalRecord = true,
	securityManager = false,
	onUploaded,
}: Readonly<{
	coachId: string;
	documents: DocumentInfo[];
	/** Whether the coach has licences (see sportRules); the licence slots show only then. */
	licences: boolean;
	/** Whether the criminal record applies (see needsCriminalRecord); its slot shows only then. */
	criminalRecord?: boolean;
	/** Whether the admin made them a Gestor de Segurança; the security slots show only then. */
	securityManager?: boolean;
	/** Called after a file is saved, so the page can reload what it shows. */
	onUploaded: () => void;
}>) {
	return (
		// The coach always manages their own documents, even inside the read-only coach panel.
		<ReadOnlyProvider readOnly={false}>
			<ul className="divide-y divide-border">
				{SLOTS.filter(
					({ docType }) =>
						(licences || !LICENCE_DOCUMENTS.has(docType)) &&
						(criminalRecord || docType !== "CRIMINAL_RECORD") &&
						(securityManager || !SECURITY_DOCUMENTS.has(docType)),
				).map(({ docType, label }) => (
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
			</ul>
		</ReadOnlyProvider>
	);
}
