import { useState } from "react";
import { type CertificationFileTarget, saveCertificationFile } from "@/api/certification";
import { showSuccess } from "@/components/ui/SuccessToast";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { downloadBlob } from "@/utils/pdfUtils";

/** Draws a certification file, to look at first or to keep as the final version. */
export function useMakeFile(
	target: CertificationFileTarget,
	make: () => Promise<File>,
	onSaved: () => void,
) {
	const [busy, setBusy] = useState<"preview" | "save" | null>(null);
	const [error, setError] = useState<string | null>(null);

	const run = async (what: "preview" | "save") => {
		setBusy(what);
		setError(null);
		try {
			const file = await make();
			if (what === "preview") {
				downloadBlob(file, file.name);
			} else {
				await saveCertificationFile(target, file);
				showSuccess(t("admin.certification.file.done"));
				onSaved();
			}
		} catch (err) {
			setError(errorMessage(err, t("admin.certification.errorMake")));
		} finally {
			setBusy(null);
		}
	};
	return { busy, error, preview: () => run("preview"), save: () => run("save") };
}
