import { useCallback, useEffect, useRef, useState } from "react";
import {
	type Attachment,
	type AttachmentOwner,
	deleteAttachment,
	fetchAttachments,
	uploadAttachment,
} from "@/api/paymentAttachments";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

/** The invoice files already stored for one entry or invoice, with attaching and removing. */
export function useAttachments(
	owner: AttachmentOwner,
	ownerId: string | null,
	onCountChange?: (count: number) => void,
) {
	const [files, setFiles] = useState<Attachment[]>([]);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Held in a ref so a caller passing a new function each render does not reload the list.
	const countChanged = useRef(onCountChange);
	countChanged.current = onCountChange;

	const reload = useCallback(async () => {
		if (!ownerId) return;
		const loaded = await fetchAttachments(owner, ownerId);
		setFiles(loaded);
		countChanged.current?.(loaded.length);
	}, [owner, ownerId]);

	useEffect(() => {
		setFiles([]);
		setError(null);
		reload().catch((err) => setError(errorMessage(err, t("components.attachments.loadError"))));
	}, [reload]);

	async function change(action: () => Promise<void>, failure: string) {
		setBusy(true);
		setError(null);
		try {
			await action();
			await reload();
		} catch (err) {
			setError(errorMessage(err, failure));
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
