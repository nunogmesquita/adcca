import { useState } from "react";
import { Link } from "react-router";
import type { DocumentSummary, EnrollmentOutcome } from "@/api/client";
import {
	confirmPublicUpload,
	type DocumentType,
	type EntityType,
	grantedEntityIds,
	requestPublicUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { EnrollmentOutcomeList, EnrollmentSuccess } from "@/components/form";
import { t } from "@/i18n";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

interface StepUploadsProps {
	athleteId: string;
	parentId: string;
	uploadToken: string | null;
	athleteName: string;
	athleteGender: string;
	whatsappLinks: { sport: string; level: string; link: string }[];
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
			label: t("enrollment.stepUploads.parentDoc", { article }),
			existingFileName: findExisting("PARENT", "CITIZEN_CARD")?.fileName,
			existingDocumentId: findExisting("PARENT", "CITIZEN_CARD")?.id,
		},
	];
	// Only offer uploads the server will accept: an existing parent matched by email on an
	// anonymous enrollment is not covered by the grant.
	const granted = grantedEntityIds(uploadToken);
	const slots: UploadSlot[] = uploadToken
		? allSlots
				.filter((slot) => granted.includes(slot.entityId))
				.map((slot) => ({ ...slot, uploadToken }))
		: [];

	return (
		<EnrollmentSuccess title={t("enrollment.stepUploads.successTitle")} onConclude={onConclude}>
			<EnrollmentOutcomeList outcomes={enrollments} />

			{whatsappLinks.length > 0 && (
				<div className="border border-status-success-text/30 bg-status-success-bg p-6 space-y-3">
					<div className="flex items-center gap-2">
						<span className="text-xl">💬</span>
						<h3 className="text-sm font-semibold text-on-surface">
							{t("enrollment.stepUploads.whatsappTitle")}
						</h3>
					</div>
					<p className="text-xs text-text-muted">
						{t("enrollment.stepUploads.whatsappDescription")}
					</p>
					<div className="space-y-2">
						{whatsappLinks.map((link) => (
							<div
								key={`${link.sport}-${link.level}`}
								className="flex items-center justify-between border border-status-success-text/40 bg-surface px-4 py-3"
							>
								<span className="text-sm font-medium text-on-surface">
									{link.sport} — {link.level}
								</span>
								<a
									href={link.link}
									target="_blank"
									rel="noopener noreferrer"
									className="text-xs font-semibold text-status-success-text hover:underline"
								>
									{t("enrollment.stepUploads.whatsappJoinBtn")} →
								</a>
							</div>
						))}
					</div>
				</div>
			)}

			<div className="border border-outline bg-surface p-6 space-y-4">
				<h3 className="text-sm font-semibold text-on-surface">
					{t("enrollment.stepUploads.title")}
				</h3>
				<p className="text-xs text-text-muted">{t("enrollment.stepUploads.uploadNote")}</p>
				<div className="space-y-3">
					{slots.map((slot) => (
						<PublicUploadSlot key={`${slot.entityType}-${slot.docType}`} {...slot} />
					))}
				</div>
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
	const [state, setState] = useState<"idle" | "uploading" | "done" | "error">(
		existingFileName ? "done" : "idle",
	);
	const [error, setError] = useState<string | null>(null);
	const [fileName, setFileName] = useState<string | null>(existingFileName ?? null);
	// Id of the document currently occupying this slot, so a replace can authorize deleting it.
	const [documentId, setDocumentId] = useState<string | null>(existingDocumentId ?? null);

	async function handleFile(file: File) {
		if (!ALLOWED_TYPES.has(file.type)) {
			setError(t("enrollment.stepUploads.uploadUseJpgPngPdf"));
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError(t("enrollment.stepUploads.uploadMaxSize"));
			return;
		}

		setState("uploading");
		setError(null);

		try {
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
			setState("done");
			setFileName(file.name);
		} catch (err) {
			setState("error");
			setError(err instanceof Error ? err.message : t("enrollment.stepUploads.uploadError"));
		}
	}

	if (state === "done") {
		return (
			<div className="border border-status-success-text/30 bg-status-success-bg px-4 py-3">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-3">
						<span
							className="material-symbols-outlined text-[18px] text-status-success-text"
							aria-hidden="true"
						>
							check_circle
						</span>
						<div>
							<p className="text-sm font-medium text-on-surface">{label}</p>
							<p className="text-xs text-text-muted">{fileName}</p>
						</div>
					</div>
					<label className="cursor-pointer text-xs font-medium text-primary hover:underline">
						<span>{t("common.replace")}</span>
						<input
							type="file"
							accept="image/jpeg,image/png,application/pdf"
							className="hidden"
							onChange={(e) => {
								const file = e.target.files?.[0];
								if (file) handleFile(file);
								e.target.value = "";
							}}
						/>
					</label>
				</div>
			</div>
		);
	}

	return (
		<div className="border border-outline bg-surface px-4 py-3">
			<div className="flex items-center justify-between">
				<p className="text-sm font-medium text-on-surface">{label}</p>
				<label className="cursor-pointer text-xs font-medium text-primary hover:underline">
					{state === "uploading" ? t("common.uploading") : t("enrollment.stepUploads.uploadSelect")}
					<input
						type="file"
						accept="image/jpeg,image/png,application/pdf"
						className="hidden"
						disabled={state === "uploading"}
						onChange={(e) => {
							const file = e.target.files?.[0];
							if (file) handleFile(file);
							e.target.value = "";
						}}
					/>
				</label>
			</div>
			{error && <p className="mt-1 text-xs text-primary">{error}</p>}
		</div>
	);
}
