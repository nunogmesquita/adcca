import { FileField } from "@/components/form";
import type { StagedFiles } from "@/features/admin/shared/uploadStagedDocuments";
import { type CoachDocument, coachDocumentLabel } from "@/utils/coachDocuments";

interface StagedDocumentsProps {
	/** The documents the coach can have (see coachDocumentsOf). */
	documents: readonly CoachDocument[];
	files: StagedFiles;
	onChange: (files: StagedFiles) => void;
	disabled?: boolean;
}

/**
 * Files chosen while a coach is being created. They are only held here; the form uploads them once
 * the coach exists, because a document needs the coach's id.
 */
export function StagedDocuments({
	documents,
	files,
	onChange,
	disabled = false,
}: Readonly<StagedDocumentsProps>) {
	return (
		<div className="space-y-3">
			<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{documents.map((docType) => (
					<li key={docType}>
						<FileField
							label={coachDocumentLabel(docType)}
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
