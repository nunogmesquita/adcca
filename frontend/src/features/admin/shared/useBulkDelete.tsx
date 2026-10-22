import { type ReactNode, useState } from "react";
import { BulkResultDialog } from "./BulkResultDialog";
import { type BulkSummary, runBulk } from "./runBulk";

interface UseBulkDeleteOptions {
	/** Deletes one row; rejects when it cannot be deleted. */
	remove: (id: string) => Promise<unknown>;
	/** The row's name, for the failure report. */
	labelOf: (id: string) => string;
	/** Reloads the list once the deletions ran. */
	refresh: () => void;
}

/**
 * The `onBulkDelete` handler for a DataTable, plus the dialog that reports the rows that could not
 * be deleted. Render [resultDialog] next to the table.
 */
export function useBulkDelete({ remove, labelOf, refresh }: UseBulkDeleteOptions) {
	const [failures, setFailures] = useState<BulkSummary | null>(null);

	async function onBulkDelete(ids: Set<string>) {
		const summary = await runBulk(ids, remove);
		refresh();
		if (summary.failed.length > 0) setFailures(summary);
	}

	const resultDialog: ReactNode = failures && (
		<BulkResultDialog summary={failures} labelOf={labelOf} onClose={() => setFailures(null)} />
	);

	return { onBulkDelete, resultDialog };
}
