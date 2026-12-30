import { useCallback, useState } from "react";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

/**
 * Something the user starts, such as a save: `busy` while it runs, and `error` says why when it
 * fails. [fallback] is for a failure that brings no reason of its own.
 */
export function useAction(fallback = t("common.requestError")) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	/** Resolves true once [work] is done, false when it failed. [failure] stands in for the fallback. */
	const run = useCallback(
		async (work: () => unknown, failure = fallback): Promise<boolean> => {
			setBusy(true);
			setError(null);
			try {
				await work();
				return true;
			} catch (err) {
				setError(errorMessage(err, failure));
				return false;
			} finally {
				setBusy(false);
			}
		},
		[fallback],
	);

	return { busy, error, setError, run };
}
