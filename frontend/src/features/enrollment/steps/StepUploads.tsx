import { useState } from "react";
import {
	confirmPublicUpload,
	type DocumentType,
	type EntityType,
	requestPublicUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { enrollmentTexts as t } from "../enrollment.texts";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

interface StepUploadsProps {
	athleteId: string;
	parentId: string;
	athleteName: string;
	athleteGender: string;
}

interface UploadSlot {
	entityType: EntityType;
	entityId: string;
	docType: DocumentType;
	label: string;
}

export function StepUploads({
	athleteId,
	parentId,
	athleteName,
	athleteGender,
}: Readonly<StepUploadsProps>) {
	const article = athleteGender === "M" ? "do" : "da";

	const slots: UploadSlot[] = [
		{
			entityType: "ATHLETE",
			entityId: athleteId,
			docType: "PHOTO",
			label: `Fotografia ${article} ${athleteName}`,
		},
		{
			entityType: "ATHLETE",
			entityId: athleteId,
			docType: "CITIZEN_CARD",
			label: `${t.stepUploads.athleteDoc(athleteGender, athleteName)}`,
		},
		{
			entityType: "PARENT",
			entityId: parentId,
			docType: "CITIZEN_CARD",
			label: `${t.stepUploads.parentDoc(athleteGender)}`,
		},
	];

	return (
		<div className="space-y-6">
			<div className="text-center space-y-3">
				<div className="text-5xl">✅</div>
				<h2 className="font-heading text-2xl font-semibold text-gray-800">
					Inscrição submetida com sucesso!
				</h2>
				<p className="text-sm text-text-light">
					A sua inscrição foi recebida. Receberá um email de confirmação em breve.
				</p>
			</div>

			<div className="rounded-xl border border-border bg-bg-light p-6 space-y-4">
				<h3 className="text-sm font-semibold text-gray-800">{t.stepUploads.title}</h3>
				<p className="text-xs text-text-light">
					Pode carregar os documentos agora ou mais tarde através do portal. O envio é opcional.
				</p>
				<div className="space-y-3">
					{slots.map((slot) => (
						<PublicUploadSlot key={`${slot.entityType}-${slot.docType}`} {...slot} />
					))}
				</div>
			</div>
		</div>
	);
}

function PublicUploadSlot({ entityType, entityId, docType, label }: Readonly<UploadSlot>) {
	const [state, setState] = useState<"idle" | "uploading" | "done" | "error">("idle");
	const [error, setError] = useState<string | null>(null);
	const [fileName, setFileName] = useState<string | null>(null);

	async function handleFile(file: File) {
		if (!ALLOWED_TYPES.has(file.type)) {
			setError("Use JPG, PNG ou PDF");
			return;
		}
		if (file.size > MAX_SIZE_BYTES) {
			setError("Máx. 10 MB");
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
			setError(err instanceof Error ? err.message : "Erro ao enviar");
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
						<span>Substituir</span>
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
		<div className="rounded-lg border border-border px-4 py-3">
			<div className="flex items-center justify-between">
				<p className="text-sm font-medium text-gray-800">{label}</p>
				<label className="cursor-pointer text-xs font-medium text-primary hover:underline">
					{state === "uploading" ? "A enviar..." : "Selecionar"}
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
