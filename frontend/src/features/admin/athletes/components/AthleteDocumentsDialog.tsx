import { useEffect, useState } from "react";
import type { AthleteDetail } from "@/api/athletes";
import { fetchParentById } from "@/api/parents";
import { Alert, Button, Dialog, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { downloadFilesZip, fetchDocumentBytes } from "@/utils/documentDownload";
import { type ExameMedicoData, fillExameMedico, printExameMedico } from "@/utils/fillExameMedico";
import { fillModelo2, type Modelo2Data, printModelo2 } from "@/utils/fillModelo2";
import { safeName } from "@/utils/pdfUtils";

interface AthleteDocumentsDialogProps {
	readonly athlete: AthleteDetail;
	/** Present when the athlete is in Futsal: the data for their Modelo 2. */
	readonly modelo2: Modelo2Data | null;
	/** Present when the athlete is eligible: the data for their exame médico. */
	readonly exameMedico: ExameMedicoData | null;
	readonly onClose: () => void;
}

interface DocumentOption {
	readonly key: string;
	readonly label: string;
	readonly available: boolean;
	/** The file name and its bytes, built only when the option is downloaded. */
	readonly build: () => Promise<{ filename: string; bytes: Uint8Array | null }>;
	/** For a form the club fills (Modelo 2, exame médico): print it on its own. */
	readonly print?: () => Promise<void>;
}

function extensionOf(fileName: string | undefined): string {
	return fileName?.includes(".") ? (fileName.split(".").pop() as string) : "pdf";
}

/**
 * Everything the club holds for one athlete in a single ZIP: the generated Modelo 2 and exame
 * médico (when they apply), the photo, the athlete's CC and the guardian's CC. The admin ticks what
 * to include; what does not exist is shown as missing.
 */
export function AthleteDocumentsDialog({
	athlete,
	modelo2,
	exameMedico,
	onClose,
}: AthleteDocumentsDialogProps) {
	const [parentCc, setParentCc] = useState<{ url: string | null; fileName?: string } | null>(null);
	const [loading, setLoading] = useState(true);
	// Everything that exists is ticked until the admin unticks it.
	const [unticked, setUnticked] = useState<Set<string>>(new Set());
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let cancelled = false;
		fetchParentById(athlete.parent.id)
			.then((parent) => {
				if (cancelled) return;
				const doc = parent.documents?.find((d) => d.docType === "CITIZEN_CARD");
				setParentCc({ url: doc?.downloadUrl ?? null, fileName: doc?.fileName });
			})
			.catch(() => {
				if (!cancelled) setParentCc({ url: null });
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [athlete.parent.id]);

	const name = safeName(athlete.name);
	const photo = athlete.documents.find((d) => d.docType === "PHOTO");
	const athleteCc = athlete.documents.find((d) => d.docType === "CITIZEN_CARD");
	const photoUrl = athlete.photoUrl ?? photo?.downloadUrl ?? null;

	async function stored(url: string | null, prefix: string, fileName?: string) {
		return {
			filename: `${prefix}_${name}.${extensionOf(fileName)}`,
			bytes: url ? await fetchDocumentBytes(url) : null,
		};
	}

	const options: DocumentOption[] = [
		...(modelo2
			? [
					{
						key: "modelo2",
						label: t("admin.athletes.modelo2"),
						available: true,
						build: async () => ({
							filename: `modelo2_${name}.pdf`,
							bytes: await fillModelo2(modelo2),
						}),
						print: () => printModelo2(modelo2),
					},
				]
			: []),
		...(exameMedico
			? [
					{
						key: "exameMedico",
						label: t("admin.athletes.exameMedico"),
						available: true,
						build: async () => ({
							filename: `exame_medico_${name}.pdf`,
							bytes: await fillExameMedico(exameMedico),
						}),
						print: () => printExameMedico(exameMedico),
					},
				]
			: []),
		{
			key: "photo",
			label: t("admin.athletes.documentsBundle.photo"),
			available: photoUrl !== null,
			build: () => stored(photoUrl, t("common.downloads.docPrefixFoto"), photo?.fileName),
		},
		{
			key: "athleteCc",
			label: t("admin.athletes.documentsBundle.athleteCc"),
			available: athleteCc?.downloadUrl != null,
			build: () =>
				stored(
					athleteCc?.downloadUrl ?? null,
					t("common.downloads.docPrefixCc"),
					athleteCc?.fileName,
				),
		},
		{
			key: "parentCc",
			label: t("admin.athletes.documentsBundle.parentCc"),
			available: parentCc?.url != null,
			build: () =>
				stored(parentCc?.url ?? null, t("common.downloads.docPrefixParentCc"), parentCc?.fileName),
		},
	];

	const isSelected = (o: DocumentOption) => o.available && !unticked.has(o.key);
	const selectedCount = options.filter(isSelected).length;

	function toggle(key: string) {
		setUnticked((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	}

	async function handlePrint(print: () => Promise<void>) {
		setBusy(true);
		setMessage(null);
		setFailed(false);
		try {
			await print();
		} catch {
			setFailed(true);
		} finally {
			setBusy(false);
		}
	}

	async function handleDownload() {
		setBusy(true);
		setMessage(null);
		setFailed(false);
		try {
			const files: Record<string, Uint8Array> = {};
			let skipped = 0;
			for (const option of options.filter(isSelected)) {
				const { filename, bytes } = await option.build();
				if (bytes) files[filename] = bytes;
				else skipped++;
			}
			if (Object.keys(files).length > 0) {
				await downloadFilesZip(files, `${t("common.downloads.athleteDocuments")}_${name}.zip`);
			}
			if (skipped > 0) {
				setMessage(t("admin.athletes.documentsBundle.skipped", { count: skipped }));
			} else {
				onClose();
			}
		} catch {
			setFailed(true);
		} finally {
			setBusy(false);
		}
	}

	return (
		<Dialog
			open
			onClose={onClose}
			title={t("admin.athletes.documentsBundle.title", { name: athlete.name })}
			description={t("admin.athletes.documentsBundle.subtitle")}
			maxWidth="max-w-md"
		>
			{loading ? (
				<LoadingState />
			) : (
				<ul className="space-y-1">
					{options.map((option) => (
						<li key={option.key} className="flex items-center gap-2">
							<label
								className={`flex flex-1 items-center gap-2 rounded px-2 py-1.5 text-sm ${option.available ? "cursor-pointer hover:bg-bg-light" : "text-text-light"}`}
							>
								<input
									type="checkbox"
									checked={isSelected(option)}
									disabled={!option.available || busy}
									onChange={() => toggle(option.key)}
									className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
								/>
								<span className="flex-1">{option.label}</span>
								{!option.available && (
									<span className="text-xs">{t("admin.athletes.documentsBundle.missing")}</span>
								)}
							</label>
							{option.print && (
								<Button
									variant="outline"
									size="sm"
									disabled={busy}
									onClick={() => option.print && handlePrint(option.print)}
									aria-label={t("admin.athletes.documentsBundle.printLabel", {
										name: option.label,
									})}
								>
									{t("admin.athletes.documentsBundle.print")}
								</Button>
							)}
						</li>
					))}
				</ul>
			)}
			{busy && <p className="mt-3 text-xs text-text-light">{t("admin.athletes.processing")}</p>}
			{message && <p className="mt-3 text-xs text-status-warning-text">{message}</p>}
			{failed && <Alert className="mt-3">{t("admin.athletes.documentsBundle.error")}</Alert>}
			<div className="mt-4 flex justify-end gap-2">
				<Button variant="outline" onClick={onClose} disabled={busy}>
					{t("common.close")}
				</Button>
				<Button onClick={handleDownload} disabled={loading || busy || selectedCount === 0}>
					{t("admin.athletes.documentsBundle.download")}
				</Button>
			</div>
		</Dialog>
	);
}
