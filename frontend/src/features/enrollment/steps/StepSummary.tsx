import { useState } from "react";
import {
	confirmPublicUpload,
	type DocumentType,
	type EntityType,
	requestPublicUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { Field } from "../components/Field";
import { enrollmentTexts as t } from "../enrollment.texts";

interface StepSummaryProps {
	consentCancel: boolean;
	setConsentCancel: (v: boolean) => void;
	consentData: boolean;
	setConsentData: (v: boolean) => void;
	consentImage: boolean;
	setConsentImage: (v: boolean) => void;
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	submitted: boolean;
	submissionResult: { athleteId: string; parentId: string } | null;
	athleteName: string;
	athleteGender: string;
	onSubmit: () => void;
	onBack: () => void;
}

export function StepSummary({
	consentCancel,
	setConsentCancel,
	consentData,
	setConsentData,
	consentImage,
	setConsentImage,
	observations,
	setObservations,
	submitting,
	submitError,
	submitted,
	submissionResult,
	athleteName,
	athleteGender,
	onSubmit,
	onBack,
}: Readonly<StepSummaryProps>) {
	const allConsented = consentCancel && consentData;

	if (submitted && submissionResult) {
		return (
			<SuccessWithUploads
				athleteId={submissionResult.athleteId}
				parentId={submissionResult.parentId}
				athleteName={athleteName}
				athleteGender={athleteGender}
			/>
		);
	}

	if (submitted) {
		return (
			<div className="space-y-5 text-center">
				<div className="text-5xl">✅</div>
				<h2 className="font-heading text-2xl font-semibold text-gray-800">
					Inscrição submetida com sucesso!
				</h2>
				<p className="text-sm text-text-light">
					A sua inscrição foi recebida. Receberá um email de confirmação em breve.
				</p>
			</div>
		);
	}

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepSummary.title}</h2>
			<p className="text-sm text-text-light">{t.stepSummary.subtitle}</p>

			<div className="space-y-4 rounded-xl border border-border bg-bg-light p-5">
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentCancel}
						onChange={(e) => setConsentCancel(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">
						{t.stepSummary.consentCancel} <span className="text-primary">{t.common.required}</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentData}
						onChange={(e) => setConsentData(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">
						{t.stepSummary.consentData} <span className="text-primary">{t.common.required}</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentImage}
						onChange={(e) => setConsentImage(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">{t.stepSummary.consentImage}</span>
				</label>
			</div>

			<Field label={t.stepSummary.observations}>
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					rows={3}
					placeholder={t.stepSummary.observationsPlaceholder}
					className="form-input resize-none"
				/>
			</Field>

			{submitError && (
				<div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">
					{submitError}
				</div>
			)}

			<div className="flex items-center justify-between pt-4">
				<button
					type="button"
					onClick={onBack}
					disabled={submitting}
					className="text-sm font-medium text-text-light hover:text-text disabled:opacity-50"
				>
					{t.navigation.back}
				</button>
				<button
					type="button"
					disabled={!allConsented || submitting}
					onClick={onSubmit}
					className="rounded-lg bg-primary px-8 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dark hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 cursor-pointer"
				>
					{submitting ? "A submeter..." : t.stepSummary.submitBtn}
				</button>
			</div>
		</div>
	);
}

// --- Post-submission upload section ---

const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

interface UploadSlot {
	entityType: EntityType;
	entityId: string;
	docType: DocumentType;
	label: string;
}

function SuccessWithUploads({
	athleteId,
	parentId,
	athleteName,
	athleteGender,
}: Readonly<{
	athleteId: string;
	parentId: string;
	athleteName: string;
	athleteGender: string;
}>) {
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
			label: `Cartão de Cidadão ${article} ${athleteName}`,
		},
		{
			entityType: "PARENT",
			entityId: parentId,
			docType: "CITIZEN_CARD",
			label: `Cartão de Cidadão ${article} Enc. Educação`,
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
				<h3 className="text-sm font-semibold text-gray-800">Documentos (opcional)</h3>
				<p className="text-xs text-text-light">
					Pode carregar agora ou mais tarde através do portal.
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
		if (!ALLOWED_TYPES.includes(file.type)) {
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
			<div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
				<span className="text-green-600">✓</span>
				<div>
					<p className="text-sm font-medium text-gray-800">{label}</p>
					<p className="text-xs text-text-light">{fileName}</p>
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
