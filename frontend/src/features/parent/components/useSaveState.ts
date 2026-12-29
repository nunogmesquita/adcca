import { useState } from "react";
import { ApiError } from "@/api/http";
import { PORTAL_STALE } from "@/api/parentPortal";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

/**
 * Saving state for the portal's dialogs: busy while saving, the server's message on failure, and a
 * distinct flag when the club changed the same data meanwhile (the parent must reload first).
 */
export function useSaveState() {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [stale, setStale] = useState(false);

	async function run(work: () => Promise<void>): Promise<boolean> {
		setBusy(true);
		setError(null);
		setStale(false);
		try {
			await work();
			return true;
		} catch (e) {
			if (e instanceof ApiError && (e.status === 409 || e.code === PORTAL_STALE)) {
				setStale(true);
				setError(t("parent.edit.stale"));
			} else {
				setError(errorMessage(e, t("parent.common.loadError")));
			}
			return false;
		} finally {
			setBusy(false);
		}
	}

	return { busy, error, stale, run };
}
