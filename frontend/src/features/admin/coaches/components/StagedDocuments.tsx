import type { DocumentType } from "@/api/documents";
import { FileField } from "@/components/form";
import type { StagedFiles } from "@/features/admin/shared/uploadStagedDocuments";
import { t } from "@/i18n";
import { LICENCE_DOCUMENTS, SECURITY_DOCUMENTS } from "@/utils/sportRules";

/** The documents a coach can have, in the order the form shows them. */
export const COACH_DOCUMENT_SLOTS: { docType: DocumentType; label: () => string }[] = [
	{ docType: "PHOTO", label: () => t("admin.coaches.sections.photo") },
	{ docType: "CITIZEN_CARD", label: () => t("admin.coaches.sections.citizenCard") },
	{ docType: "CRIMINAL_RECORD", label: () => t("admin.coaches.sections.criminalRecord") },
	{ docType: "TPTD_CERTIFICATE", label: () => t("admin.coaches.sections.tptdCertificate") },
	{ docType: "UEFA_LICENSE", label: () => t("admin.coaches.sections.uefaLicense") },
	{ docType: "LINK_DECLARATION", label: () => t("admin.coaches.sections.linkDeclaration") },
	{ docType: "SBV_DIPLOMA", label: () => t("admin.coaches.sections.sbvDiploma") },
	{ docType: "SECURITY_COURSE", label: () => t("admin.coaches.sections.securityCourse") },
	{ docType: "PHYSIO_LICENCE", label: () => t("admin.coaches.sections.physioLicence") },
];

interface StagedDocumentsProps {
	files: StagedFiles;
	onChange: (files: StagedFiles) => void;
	disabled?: boolean;
	/** The licence documents are offered only to coaches with licences (see sportRules). */
	licences?: boolean;
	/** The criminal record is offered to Futsal and Voleibol coaches and to a Gestor de Segurança. */
	criminalRecord?: boolean;
	/** The security documents are offered only to a Gestor de Segurança. */
	securityManager?: boolean;
	/** The Cédula Profissional is offered only to someone with the Fisioterapeuta role. */
	physio?: boolean;
}

/**
 * Files chosen while a coach is being created. They are only held here; the form uploads them once
 * the coach exists, because a document needs the coach's id.
 */
export function StagedDocuments({
	files,
	onChange,
	disabled = false,
	licences = true,
	criminalRecord = true,
	securityManager = false,
	physio = false,
}: Readonly<StagedDocumentsProps>) {
	return (
		<div className="space-y-3">
			<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{COACH_DOCUMENT_SLOTS.filter(
					({ docType }) =>
						(licences || !LICENCE_DOCUMENTS.has(docType)) &&
						(criminalRecord || docType !== "CRIMINAL_RECORD") &&
						(physio || docType !== "PHYSIO_LICENCE") &&
						(securityManager || !SECURITY_DOCUMENTS.has(docType)),
				).map(({ docType, label }) => (
					<li key={docType}>
						<FileField
							label={label()}
							kind={docType === "PHOTO" ? "photo" : "document"}
							file={files[docType]}
							disabled={disabled}
							onPick={(file) => onChange({ ...files, [docType]: file })}
							onRemove={() => {
								const { [docType]: _removed, ...rest } = files;
								onChange(rest);
							}}
						/>
					</li>
				))}
			</ul>
		</div>
	);
}
