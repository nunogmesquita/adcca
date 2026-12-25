import { useState } from "react";
import type { CertificationFile, CertificationFileTarget } from "@/api/certification";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { useMakeFile } from "../useMakeFile";
import { SavedFileLine } from "./SavedFileLine";

interface GeneratedFileProps {
	readonly target: CertificationFileTarget;
	/** Draws the file from today's data. */
	readonly make: () => Promise<File>;
	readonly saved: CertificationFile | null;
	/** After a file is saved or deleted. */
	readonly onChange: () => void;
}

/** A file the app draws: look at it first, then save it with today's date until it is made again. */
export function GeneratedFile({ target, make, saved, onChange }: GeneratedFileProps) {
	const [asking, setAsking] = useState(false);
	const { busy, error, preview, save } = useMakeFile(target, make, onChange);
	return (
		<div className="space-y-3">
			<SavedFileLine file={saved} onDeleted={onChange} />
			{error && <Alert>{error}</Alert>}
			<div className="flex flex-wrap gap-2">
				<Button
					variant="outline"
					disabled={busy !== null}
					loading={busy === "preview"}
					loadingText={t("admin.certification.file.making")}
					onClick={preview}
				>
					{t("admin.certification.file.preview")}
				</Button>
				<Button
					disabled={busy !== null}
					loading={busy === "save"}
					loadingText={t("admin.certification.file.making")}
					onClick={() => (saved ? setAsking(true) : save())}
				>
					{saved ? t("admin.certification.file.again") : t("admin.certification.file.save")}
				</Button>
			</div>
			<ConfirmDialog
				open={asking}
				variant="primary"
				title={t("admin.certification.file.replaceTitle")}
				message={t("admin.certification.file.replaceText", { date: formatDate(saved?.savedAt) })}
				confirmLabel={t("admin.certification.file.replaceConfirm")}
				onConfirm={() => {
					setAsking(false);
					save();
				}}
				onCancel={() => setAsking(false)}
			/>
		</div>
	);
}
