import type { BulkResult } from "@/api/bulkDelete";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface BulkResultDialogProps {
	summary: BulkResult;
	labelOf: (id: string) => string;
	onClose: () => void;
}

/** Tells the admin which of the selected rows could not be deleted, and why. */
export function BulkResultDialog({ summary, labelOf, onClose }: Readonly<BulkResultDialogProps>) {
	return (
		<Dialog open onClose={onClose} title={t("table.bulkResultTitle")} maxWidth="max-w-md">
			<p className="text-sm text-text-light">
				{t("table.bulkResultSummary", {
					ok: String(summary.succeeded.length),
					failed: String(summary.failed.length),
				})}
			</p>
			<ul className="mt-3 space-y-1 text-sm text-on-surface">
				{summary.failed.map((f) => (
					<li key={f.id}>
						<strong>{labelOf(f.id)}</strong> — {f.message}
					</li>
				))}
			</ul>
			<DialogFooter>
				<Button onClick={onClose}>{t("common.close")}</Button>
			</DialogFooter>
		</Dialog>
	);
}
