import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

/** "archive" for records whose removal is an archive (reversible), not a deletion. */
export type BulkRemoveKind = "delete" | "archive";

interface BulkDeleteDialogProps {
	count: number;
	entityLabel: string;
	kind?: BulkRemoveKind;
	onConfirm: () => void;
	onCancel: () => void;
}

export function BulkDeleteDialog({
	count,
	entityLabel,
	kind = "delete",
	onConfirm,
	onCancel,
}: Readonly<BulkDeleteDialogProps>) {
	return (
		<Dialog
			open
			onClose={onCancel}
			title={t(kind === "archive" ? "table.bulkArchiveTitle" : "table.bulkDeleteTitle", {
				entity: entityLabel,
			})}
			maxWidth="max-w-md"
		>
			<p className="text-sm text-text-light">
				{t(kind === "archive" ? "table.bulkArchiveMessage" : "table.bulkDeleteMessage", {
					count: String(count),
					entity: entityLabel,
				})}
			</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
				<Button variant="destructive" onClick={onConfirm}>
					{kind === "archive" ? t("common.archive") : t("common.delete")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
