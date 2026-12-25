import { useState } from "react";
import { type CertificationFile, deleteCertificationFile } from "@/api/certification";
import { ConfirmDialog, IconButton } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface SavedFileLineProps {
	readonly file: CertificationFile | null;
	/** After the file is deleted. */
	readonly onDeleted: () => void;
}

/** The file saved for the certification, with the day it was frozen; or that there is none. */
export function SavedFileLine({ file, onDeleted }: SavedFileLineProps) {
	const [asking, setAsking] = useState(false);
	const [deleting, setDeleting] = useState(false);
	if (!file) return <p className="text-sm text-text-light">{t("admin.certification.file.none")}</p>;

	const date = formatDate(file.savedAt);
	const remove = async () => {
		setDeleting(true);
		try {
			await deleteCertificationFile(file.documentId);
			setAsking(false);
			onDeleted();
		} catch (err) {
			reportRequestFailure(err);
		} finally {
			setDeleting(false);
		}
	};
	return (
		<div className="flex flex-wrap items-center gap-x-2 text-sm">
			<a
				href={file.url}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={t("admin.certification.file.open", { name: file.fileName })}
				className="min-w-0 break-all text-primary underline-offset-2 hover:underline"
			>
				{file.fileName}
			</a>
			<span className="text-text-light">{t("admin.certification.file.saved", { date })}</span>
			<IconButton
				icon="delete"
				label={t("admin.certification.file.remove")}
				onClick={() => setAsking(true)}
			/>
			<ConfirmDialog
				open={asking}
				title={t("admin.certification.file.removeTitle")}
				message={t("admin.certification.file.removeText", { date })}
				confirmLabel={t("admin.certification.file.removeConfirm")}
				loading={deleting}
				onConfirm={remove}
				onCancel={() => setAsking(false)}
			/>
		</div>
	);
}
