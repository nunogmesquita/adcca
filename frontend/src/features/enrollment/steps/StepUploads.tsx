import { useState } from "react";
import { Link } from "react-router";
import type { DocumentSummary, EnrollmentSubmissionResponse } from "@/api/client";
import {
	confirmPublicUpload,
	type DocumentType,
	deletePublicDocument,
	type EntityType,
	fetchPublicDocumentUrl,
	grantedEntityIds,
	requestPublicUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { FileUploadDialog } from "@/components/FileUploadDialog";
import { EnrollmentSuccess } from "@/components/form";
import { DocumentList, DocumentRow, ICONS } from "@/components/ui";
import { t } from "@/i18n";
import { fileHint } from "@/utils/documentFile";
import { errorMessage } from "@/utils/errorMessage";
import { shortName } from "@/utils/shortName";
import { SubmissionOutcome } from "../components/SubmissionOutcome";
import type { AthleteAnswers } from "../enrollmentAnswers";

interface StepUploadsProps {
	athlete: Pick<AthleteAnswers, "name" | "gender">;
	/** What the server answered to the sign-up. */
	result: EnrollmentSubmissionResponse;
	/** The documents a renewed athlete and their guardian already have on file. */
	existingDocuments?: DocumentSummary[];
	onConclude: () => void;
}

interface UploadSlot {
	uploadToken: string;
	entityType: EntityType;
	entityId: string;
	docType: DocumentType;
	label: string;
	existingFileName?: string;
	existingDocumentId?: string;
}

export function StepUploads({
	athlete,
	result,
	existingDocuments = [],
	onConclude,
}: Readonly<StepUploadsProps>) {
	const { athleteId, parentId, uploadToken } = result;
	const who = { article: athlete.gender === "M" ? "do" : "da", name: shortName(athlete.name) };

	function slot(
		entityType: EntityType,
		entityId: string,
		docType: DocumentType,
		label: string,
	): Omit<UploadSlot, "uploadToken"> {
		const onFile = existingDocuments.find(
			(d) => d.entityType === entityType && d.docType === docType,
		);
		return {
			entityType,
			entityId,
			docType,
			label,
			existingFileName: onFile?.fileName,
			existingDocumentId: onFile?.id,
		};
	}

	const allSlots = [
		slot("ATHLETE", athleteId, "PHOTO", t("enrollment.stepUploads.photoDoc", who)),
		slot("ATHLETE", athleteId, "CITIZEN_CARD", t("enrollment.stepUploads.athleteDoc", who)),
		slot("PARENT", parentId, "CITIZEN_CARD", t("enrollment.stepUploads.parentDoc")),
	];
	// Only offer uploads the server will accept: a new sign-up's grant covers the athlete only;
	// a renewal's also covers the verified parent.
	const granted = grantedEntityIds(uploadToken);
	const slots: UploadSlot[] = uploadToken
		? allSlots.filter((s) => granted.includes(s.entityId)).map((s) => ({ ...s, uploadToken }))
		: [];

	return (
		<EnrollmentSuccess title={t("enrollment.stepUploads.successTitle")} onConclude={onConclude}>
			<SubmissionOutcome result={result} />

			<div className="border border-outline bg-surface p-6 space-y-4">
				<h3 className="text-sm font-semibold text-on-surface">
					{t("enrollment.stepUploads.title")}
				</h3>
				<p className="text-xs text-text-muted">{t("enrollment.stepUploads.uploadNote")}</p>
				<DocumentList>
					{slots.map((s) => (
						<PublicUploadSlot key={`${s.entityType}-${s.docType}`} {...s} />
					))}
				</DocumentList>
			</div>

			<div className="border border-outline bg-surface p-6 text-center space-y-3">
				<p className="text-sm text-on-surface-variant">
					{t("enrollment.stepUploads.equipmentCta")}
				</p>
				<Link
					to={`/inscricoes/equipamentos/${athleteId}`}
					className="inline-block bg-primary px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary/90"
				>
					{t("enrollment.stepUploads.equipmentBtn")}
				</Link>
			</div>
		</EnrollmentSuccess>
	);
}

function PublicUploadSlot({
	uploadToken,
	entityType,
	entityId,
	docType,
	label,
	existingFileName,
	existingDocumentId,
}: Readonly<UploadSlot>) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showUpload, setShowUpload] = useState(false);
	const [fileName, setFileName] = useState<string | null>(existingFileName ?? null);
	// Id of the document currently occupying this slot, so a replace can authorize deleting it.
	const [documentId, setDocumentId] = useState<string | null>(existingDocumentId ?? null);
	const kind = docType === "PHOTO" ? "photo" : "document";

	async function send(file: File) {
		const { documentId: newDocumentId, uploadUrl } = await requestPublicUploadUrl(
			{
				entityType,
				entityId,
				docType,
				fileName: file.name,
				contentType: file.type,
				fileSize: file.size,
				replaceDocumentId: documentId ?? undefined,
			},
			uploadToken,
		);
		await uploadFileToS3(uploadUrl, file);
		await confirmPublicUpload(newDocumentId, uploadToken);
		setDocumentId(newDocumentId);
		setFileName(file.name);
		setError(null);
	}

	// Opens the tab on the click itself (browsers block a tab opened after a request), then sends it
	// to the short-lived link.
	async function handleOpen() {
		if (!documentId) return;
		const tab = window.open("", "_blank");
		setError(null);
		try {
			const url = await fetchPublicDocumentUrl(documentId, uploadToken);
			if (tab) tab.location.href = url;
			else window.location.assign(url);
		} catch (err) {
			tab?.close();
			setError(errorMessage(err, t("components.documentUpload.errorOpen")));
		}
	}

	async function handleRemove() {
		if (!documentId) return;
		setBusy(true);
		setError(null);
		try {
			await deletePublicDocument(documentId, uploadToken);
			setDocumentId(null);
			setFileName(null);
		} catch (err) {
			setError(errorMessage(err, t("enrollment.stepUploads.uploadError")));
		} finally {
			setBusy(false);
		}
	}

	return (
		<li className="py-2.5">
			<DocumentRow
				icon={docType === "PHOTO" ? ICONS.photo : ICONS.idCard}
				title={label}
				detail={fileName ?? fileHint(kind)}
				hasFile={fileName !== null}
				busy={busy}
				onDownload={documentId ? () => void handleOpen() : undefined}
				onUpload={() => setShowUpload(true)}
				onDelete={handleRemove}
				as="div"
			/>
			{error && (
				<p role="alert" className="mt-1 text-xs text-status-danger-text">
					{error}
				</p>
			)}
			{showUpload && (
				<FileUploadDialog
					title={label}
					kind={kind}
					onSend={send}
					onSent={() => setShowUpload(false)}
					onClose={() => setShowUpload(false)}
				/>
			)}
		</li>
	);
}
