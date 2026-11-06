import { useCallback, useEffect, useState } from "react";
import { apiErrorMessage } from "@/api/http";
import {
	type Attachment,
	type AttachmentOwner,
	deleteAttachment,
	fetchAttachments,
	uploadAttachment,
} from "@/api/paymentAttachments";
import { t } from "@/i18n";

/** The invoice files already stored for one entry or invoice, with attaching and removing. */
export function useAttachments(
	owner: AttachmentOwner,
	ownerId: string | null,
	onCountChange?: (count: number) => void,
) {
	const [files, setFiles] = useState<Attachment[]>([]);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const reload = useCallback(async () => {
		if (!ownerId) return;
		const loaded = await fetchAttachments(owner, ownerId);
		setFiles(loaded);
		onCountChange?.(loaded.length);
	}, [owner, ownerId, onCountChange]);

	useEffect(() => {
		setFiles([]);
		setError(null);
		reload().catch((err) => setError(apiErrorMessage(err, t("components.attachments.loadError"))));
	}, [reload]);

	async function change(action: () => Promise<void>, failure: string) {
		setBusy(true);
		setError(null);
		try {
			await action();
			await reload();
		} catch (err) {
			setError(apiErrorMessage(err, failure));
		} finally {
			setBusy(false);
		}
	}

	return {
		files,
		busy,
		error,
		add: (file: File) =>
			ownerId
				? change(
						() => uploadAttachment(owner, ownerId, file),
						t("components.attachments.uploadError"),
					)
				: Promise.resolve(),
		remove: (id: string) =>
			ownerId
				? change(
						() => deleteAttachment(owner, ownerId, id),
						t("components.attachments.deleteError"),
					)
				: Promise.resolve(),
	};
}
