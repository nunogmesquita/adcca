import { useState } from "react";
import { CcValidityWarning, Field, FileField } from "@/components/form";
import { FormDialog } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import type { FileKind } from "@/utils/documentFile";

interface FileUploadDialogProps {
	/** What is being sent, e.g. "Cartão de Cidadão". */
	readonly title: string;
	readonly description?: string;
	readonly kind: FileKind;
	/**
	 * Asks a new Cartão de Cidadão's expiry date: optional for the club, required in the parent
	 * portal, whose server needs it.
	 */
	readonly cardValidity?: "optional" | "required";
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
	cardValidity,
	onSend,
	onSent,
	onClose,
}: FileUploadDialogProps) {
	const [file, setFile] = useState<File | null>(null);
	const [validity, setValidity] = useState("");
	// A date typed must not be in the past; leaving it empty is fine unless it is required.
	const ready =
		file !== null && (validity === "" ? cardValidity !== "required" : validity >= todayIso());

	async function send() {
		if (!file) return;
		await onSend(file, cardValidity && validity !== "" ? validity : undefined);
		onSent();
	}

	return (
		<FormDialog
			title={title}
			description={description}
			submitLabel={t("components.files.send")}
			submittingLabel={t("components.files.uploading")}
			submitDisabled={!ready}
			onSubmit={send}
			onClose={onClose}
		>
			<FileField
				label={t("components.files.file")}
				kind={kind}
				file={file}
				onPick={setFile}
				onRemove={() => setFile(null)}
				required
			/>
			{cardValidity && (
				<div>
					<Field
						label={t("components.documentUpload.ccValidityLabel")}
						type="date"
						value={validity}
						onChange={setValidity}
						min={todayIso()}
						required={cardValidity === "required"}
					/>
					<CcValidityWarning ccValidity={validity} />
				</div>
			)}
		</FormDialog>
	);
}
