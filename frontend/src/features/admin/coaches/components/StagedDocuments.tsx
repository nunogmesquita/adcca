import { useRef, useState } from "react";
import type { DocumentType } from "@/api/documents";
import { t } from "@/i18n";
import { documentFileProblem } from "@/utils/documentFile";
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
];

export type StagedFiles = Partial<Record<DocumentType, File>>;

interface StagedDocumentsProps {
	files: StagedFiles;
	onChange: (files: StagedFiles) => void;
	disabled?: boolean;
	/** The licence documents are offered only to coaches with licences (see sportRules). */
	licences?: boolean;
	/** The security documents are offered only to a Gestor de Segurança. */
	securityManager?: boolean;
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
	securityManager = false,
}: Readonly<StagedDocumentsProps>) {
	return (
		<div className="space-y-3">
			<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{COACH_DOCUMENT_SLOTS.filter(
					({ docType }) =>
						(licences || !LICENCE_DOCUMENTS.has(docType)) &&
						(securityManager || !SECURITY_DOCUMENTS.has(docType)),
				).map(({ docType, label }) => (
					<li key={docType}>
						<Slot
							label={label()}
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

function Slot({
	label,
	file,
	disabled,
	onPick,
	onRemove,
}: Readonly<{
	label: string;
	file: File | undefined;
	disabled: boolean;
	onPick: (file: File) => void;
	onRemove: () => void;
}>) {
	const input = useRef<HTMLInputElement>(null);
	const [problem, setProblem] = useState<string | null>(null);

	function handle(picked: File | undefined) {
		if (!picked) return;
		const found = documentFileProblem(picked);
		setProblem(found);
		if (!found) onPick(picked);
		if (input.current) input.current.value = "";
	}

	return (
		<div className="rounded-lg border border-border p-3">
			<p className="text-sm font-medium text-on-surface">{label}</p>
			{file ? (
				<div className="mt-1 flex items-center justify-between gap-2">
					<span className="truncate text-xs text-text-light">{file.name}</span>
					<button
						type="button"
						onClick={() => {
							setProblem(null);
							onRemove();
						}}
						disabled={disabled}
						className="shrink-0 cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
					>
						{t("admin.coaches.staged.remove")}
					</button>
				</div>
			) : (
				<button
					type="button"
					onClick={() => input.current?.click()}
					disabled={disabled}
					className="mt-1 cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
				>
					{t("admin.coaches.staged.choose")}
				</button>
			)}
			{problem && <p className="mt-1 text-xs text-status-danger-text">{problem}</p>}
			<input
				ref={input}
				type="file"
				accept=".jpg,.jpeg,.png,.pdf"
				className="hidden"
				aria-label={label}
				onChange={(e) => handle(e.target.files?.[0])}
			/>
		</div>
	);
}
