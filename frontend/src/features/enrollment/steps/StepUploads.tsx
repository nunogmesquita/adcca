import { useState } from "react";
import { Link } from "react-router";
import type { DocumentSummary, EnrollmentOutcome } from "@/api/client";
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
import {
	CalendarLinks,
	EnrollmentOutcomeList,
	EnrollmentSuccess,
	WhatsAppGroupLinks,
} from "@/components/form";
import { DocumentList, DocumentRow, ICONS } from "@/components/ui";
import { t } from "@/i18n";
import { fileHint } from "@/utils/documentFile";
import { errorMessage } from "@/utils/errorMessage";

interface StepUploadsProps {
	athleteId: string;
	parentId: string;
	uploadToken: string | null;
	athleteName: string;
	athleteGender: string;
	whatsappLinks: { sport: string; level: string; link: string }[];
	calendarLinks?: { sport: string; level: string; link: string }[];
	enrollments?: EnrollmentOutcome[];
	onConclude: () => void;
	existingDocuments?: DocumentSummary[];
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
	athleteId,
	parentId,
	uploadToken,
	athleteName,
	athleteGender,
	whatsappLinks,
	calendarLinks = [],
	enrollments = [],
	onConclude,
	existingDocuments = [],
}: Readonly<StepUploadsProps>) {
	const article = athleteGender === "M" ? "do" : "da";

	function findExisting(entityType: string, docType: string): DocumentSummary | undefined {
		return existingDocuments.find((d) => d.entityType === entityType && d.docType === docType);
	}

	const allSlots: Omit<UploadSlot, "uploadToken">[] = [
		{
			entityType: "ATHLETE",
			entityId: athleteId,
			docType: "PHOTO",
			label: t("enrollment.stepUploads.photoDoc", { article, name: athleteName }),
			existingFileName: findExisting("ATHLETE", "PHOTO")?.fileName,
			existingDocumentId: findExisting("ATHLETE", "PHOTO")?.id,
		},
		{
			entityType: "ATHLETE",
			entityId: athleteId,
			docType: "CITIZEN_CARD",
			label: t("enrollment.stepUploads.athleteDoc", { article, name: athleteName }),
			existingFileName: findExisting("ATHLETE", "CITIZEN_CARD")?.fileName,
			existingDocumentId: findExisting("ATHLETE", "CITIZEN_CARD")?.id,
		},
		{
			entityType: "PARENT",
			entityId: parentId,
			docType: "CITIZEN_CARD",
			label: t("enrollment.stepUploads.parentDoc"),
			existingFileName: findExisting("PARENT", "CITIZEN_CARD")?.fileName,
			existingDocumentId: findExisting("PARENT", "CITIZEN_CARD")?.id,
		},
	];
	// Only offer uploads the server will accept: a new sign-up's grant covers the athlete only;
	// a renewal's also covers the verified parent.
	const granted = grantedEntityIds(uploadToken);
	const slots: UploadSlot[] = uploadToken
		? allSlots
				.filter((slot) => granted.includes(slot.entityId))
				.map((slot) => ({ ...slot, uploadToken }))
		: [];

	return (
		<EnrollmentSuccess title={t("enrollment.stepUploads.successTitle")} onConclude={onConclude}>
			<EnrollmentOutcomeList outcomes={enrollments} />

			<WhatsAppGroupLinks links={whatsappLinks} />

			<CalendarLinks links={calendarLinks} />

			<div className="border border-outline bg-surface p-6 space-y-4">
				<h3 className="text-sm font-semibold text-on-surface">
					{t("enrollment.stepUploads.title")}
				</h3>
				<p className="text-xs text-text-muted">{t("enrollment.stepUploads.uploadNote")}</p>
				<DocumentList>
					{slots.map((slot) => (
						<PublicUploadSlot key={`${slot.entityType}-${slot.docType}`} {...slot} />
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
