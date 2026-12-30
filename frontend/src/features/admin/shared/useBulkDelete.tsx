import { type ReactNode, useState } from "react";
import type { BulkResult } from "@/api/bulkDelete";
import { BulkResultDialog } from "./BulkResultDialog";
import { runBulk } from "./runBulk";

interface CommonOptions {
	/** The row's name, for the failure report. */
	labelOf: (id: string) => string;
	/** Reloads the list once the deletions ran. */
	refresh: () => void;
}

type UseBulkDeleteOptions = CommonOptions &
	(
		| {
				/** Deletes one row; rejects when it cannot be deleted. */
				remove: (id: string) => Promise<unknown>;
				removeMany?: never;
		  }
		| {
				/** Deletes all the rows in one request, which reports the ones it could not delete. */
				removeMany: (ids: string[]) => Promise<BulkResult>;
				remove?: never;
		  }
	);

/**
 * The `onBulkDelete` handler for a DataTable, plus the dialog that reports the rows that could not
 * be deleted. Render [resultDialog] next to the table.
 */
export function useBulkDelete(options: UseBulkDeleteOptions) {
	const { labelOf, refresh } = options;
	const [failures, setFailures] = useState<BulkResult | null>(null);

	async function onBulkDelete(ids: Set<string>) {
		const summary = options.removeMany
			? await options.removeMany([...ids])
			: await runBulk(ids, options.remove);
		refresh();
		if (summary.failed.length > 0) setFailures(summary);
	}

	const resultDialog: ReactNode = failures && (
		<BulkResultDialog summary={failures} labelOf={labelOf} onClose={() => setFailures(null)} />
	);

	return { onBulkDelete, resultDialog };
}
