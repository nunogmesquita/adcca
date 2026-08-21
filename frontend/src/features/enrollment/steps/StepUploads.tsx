import { useState } from "react";
import { Link } from "react-router";
import {
	confirmPublicUpload,
	type DocumentType,
	type EntityType,
	requestPublicUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import type { DocumentSummary } from "@/api/client";
import { EnrollmentSuccess } from "@/components/form";
import { t } from "@/i18n";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

interface StepUploadsProps {
	athleteId: string;
	parentId: string;
	athleteName: string;
	athleteGender: string;
	whatsappLinks: { sport: string; level: string; link: string }[];
	onConclude: () => void;
	existingDocuments?: DocumentSummary[];
}

interface UploadSlot {
	entityType: EntityType;
	entityId: string;
	docType: DocumentType;
	label: string;
	existingFileName?: string;
}

export function StepUploads({
	athleteId,
	parentId,
	athleteName,
	athleteGender,
	whatsappLinks,
	onConclude,
	existingDocuments = [],
}: Readonly<StepUploadsProps>) {
	const article = athleteGender === "M" ? "do" : "da";

	function findExisting(entityType: string, docType: string): string | undefined {
		const doc = existingDocuments.find(
			(d) => d.entityType === entityType && d.docType === docType,
		);
		return doc?.fileName;
	}

	const slots: UploadSlot[] = [
		{
			entityType: "ATHLETE",
			entityId: athleteId,
			docType: "PHOTO",
			label: t("enrollment.stepUploads.photoDoc", { article, name: athleteName }),
			existingFileName: findExisting("ATHLETE", "PHOTO"),
		},
		{
			entityType: "ATHLETE",
			entityId: athleteId,
			docType: "CITIZEN_CARD",
			label: t("enrollment.stepUploads.athleteDoc", { article, name: athleteName }),
			existingFileName: findExisting("ATHLETE", "CITIZEN_CARD"),
		},
		{
			entityType: "PARENT",
			entityId: parentId,
			docType: "CITIZEN_CARD",
			label: t("enrollment.stepUploads.parentDoc", { article }),
			existingFileName: findExisting("PARENT", "CITIZEN_CARD"),
		},
	];

	return (
		<EnrollmentSuccess title={t("enrollment.stepUploads.successTitle")} onConclude={onConclude}>
			{whatsappLinks.length > 0 && (
				<div className="rounded-xl border border-green-200 bg-green-50 p-6 space-y-3">
					<div className="flex items-center gap-2">
						<span className="text-xl">💬</span>
						<h3 className="text-sm font-semibold text-gray-800">
							{t("enrollment.stepUploads.whatsappTitle")}
						</h3>
					</div>
					<p className="text-xs text-text-light">
						{t("enrollment.stepUploads.whatsappDescription")}
					</p>
					<div className="space-y-2">
						{whatsappLinks.map((link) => (
							<div
								key={`${link.sport}-${link.level}`}
								className="flex items-center justify-between rounded-lg border border-green-300 bg-white px-4 py-3"
							>
								<span className="text-sm font-medium text-gray-800">
									{link.sport} — {link.level}
								</span>
								<a
									href={link.link}
									target="_blank"
									rel="noopener noreferrer"
									className="text-xs font-semibold text-green-700 hover:underline"
								>
									{t("enrollment.stepUploads.whatsappJoinBtn")} →
								</a>
							</div>
						))}
					</div>
				</div>
			)}

			<div className="rounded-xl border border-border bg-white p-6 space-y-4">
				<h3 className="text-sm font-semibold text-gray-800">{t("enrollment.stepUploads.title")}</h3>
				<p className="text-xs text-text-light">{t("enrollment.stepUploads.uploadNote")}</p>
				<div className="space-y-3">
					{slots.map((slot) => (
						<PublicUploadSlot key={`${slot.entityType}-${slot.docType}`} {...slot} />
					))}
				</div>
			</div>

			<div className="rounded-xl border border-border bg-white p-6 text-center space-y-3">
				<p className="text-sm text-gray-700">{t("enrollment.stepUploads.equipmentCta")}</p>
				<Link
					to={`/inscricoes/equipamentos/${athleteId}`}
					className="inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary/90"
				>
					{t("enrollment.stepUploads.equipmentBtn")}
				</Link>
			</div>
		</EnrollmentSuccess>
	);
}

function PublicUploadSlot({ entityType, entityId, docType, label, existingFileName }: Readonly<UploadSlot>) {
	const [state, setState] = useState<"idle" | "uploading" | "done" | "error">(
		existingFileName ? "done" : "idle",
	);
	const [error, setError] = useState<string | null>(null);
	const [fileName, setFileName] = useState<string | null>(existingFileName ?? null);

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
			const { documentId, uploadUrl } = await requestPublicUploadUrl({
				entityType,
				entityId,
				docType,
				fileName: file.name,
				contentType: file.type,
				fileSize: file.size,
			});
			await uploadFileToS3(uploadUrl, file);
			await confirmPublicUpload(documentId);
			setState("done");
			setFileName(file.name);
		} catch (err) {
			setState("error");
			setError(err instanceof Error ? err.message : t("enrollment.stepUploads.uploadError"));
		}
	}

	if (state === "done") {
		return (
			<div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-3">
						<span className="text-green-600">✓</span>
						<div>
							<p className="text-sm font-medium text-gray-800">{label}</p>
							<p className="text-xs text-text-light">{fileName}</p>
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
		<div className="rounded-lg border border-border bg-white px-4 py-3">
			<div className="flex items-center justify-between">
				<p className="text-sm font-medium text-gray-800">{label}</p>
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
			{error && <p className="mt-1 text-xs text-red-600">{error}</p>}
		</div>
	);
}
