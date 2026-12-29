import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

export interface BulkFailure {
	id: string;
	message: string;
}

export interface BulkSummary {
	succeeded: string[];
	failed: BulkFailure[];
}

/**
 * Runs [action] for every id, all at once, and reports which succeeded and which failed instead of
 * stopping at the first error. [action] rejects (or throws) to signal a failure.
 */
export async function runBulk(
	ids: Iterable<string>,
	action: (id: string) => Promise<unknown>,
): Promise<BulkSummary> {
	const list = [...ids];
	const results = await Promise.allSettled(list.map((id) => action(id)));
	const summary: BulkSummary = { succeeded: [], failed: [] };
	results.forEach((result, i) => {
		const id = list[i] as string;
		if (result.status === "fulfilled") {
			summary.succeeded.push(id);
		} else {
			const reason = result.reason;
			summary.failed.push({
				id,
				message: errorMessage(reason, t("common.requestError")),
			});
		}
	});
	return summary;
}
