import { useState } from "react";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

/** Busy while a change is being saved, and the server's reason when it fails. */
export function useSaveState() {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	/** Resolves true when [work] was done. */
	async function run(work: () => Promise<void>): Promise<boolean> {
		setBusy(true);
		setError(null);
		try {
			await work();
			return true;
		} catch (e) {
			setError(errorMessage(e, t("common.requestError")));
			return false;
		} finally {
			setBusy(false);
		}
	}

	return { busy, error, run };
}
