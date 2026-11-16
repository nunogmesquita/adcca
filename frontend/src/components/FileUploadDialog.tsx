import { type FormEvent, useState } from "react";
import { CcValidityWarning, Field, FileField } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import type { FileKind } from "@/utils/documentFile";

interface FileUploadDialogProps {
	/** What is being sent, e.g. "Cartão de Cidadão". */
	readonly title: string;
	readonly description?: string;
	readonly kind: FileKind;
	/** A new Cartão de Cidadão goes with its expiry date. */
	readonly askCardValidity?: boolean;
	/** Sends the file; rejects with what went wrong, which stays on screen. */
	readonly onSend: (file: File, cardValidity?: string) => Promise<void>;
	/** Called once the file is sent. */
	readonly onSent: () => void;
	readonly onClose: () => void;
}

/**
 * Sends one file of a record, the same in every portal: pick, drop or paste it, add the card's
 * expiry date when it is a Cartão de Cidadão, then Enviar.
 */
export function FileUploadDialog({
	title,
	description,
	kind,
	askCardValidity = false,
	onSend,
	onSent,
	onClose,
}: FileUploadDialogProps) {
	const [file, setFile] = useState<File | null>(null);
	const [validity, setValidity] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// The card's expiry date is optional; a date typed must not be in the past.
	const ready = file !== null && (validity === "" || validity >= todayIso());

	async function submit(event: FormEvent) {
		event.preventDefault();
		if (!file || !ready) return;
		setBusy(true);
		setError(null);
		try {
			await onSend(file, askCardValidity && validity !== "" ? validity : undefined);
			onSent();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("components.files.uploadError"));
			setBusy(false);
		}
	}

	return (
		<Dialog open onClose={busy ? () => {} : onClose} title={title} description={description}>
			<form onSubmit={submit} className="space-y-4">
				<FileField
					label={t("components.files.file")}
					kind={kind}
					file={file}
					onPick={setFile}
					onRemove={() => setFile(null)}
					disabled={busy}
					required
				/>
				{askCardValidity && (
					<div>
						<Field
							label={t("components.documentUpload.ccValidityLabel")}
							type="date"
							value={validity}
							onChange={setValidity}
							min={todayIso()}
						/>
						<CcValidityWarning ccValidity={validity} />
					</div>
				)}
				{error && <Alert>{error}</Alert>}
				<DialogFooter>
					<Button variant="outline" type="button" disabled={busy} onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button
						type="submit"
						disabled={!ready}
						loading={busy}
						loadingText={t("components.files.uploading")}
					>
						{t("components.files.send")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
