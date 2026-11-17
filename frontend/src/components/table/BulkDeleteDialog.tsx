import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

/**
 * "archive" for records whose removal is an archive (reversible), not a deletion; "cancelSeason"
 * for cancelling the rows' enrollments in the season shown, keeping the records.
 */
export type BulkRemoveKind = "delete" | "archive" | "cancelSeason";

/** The texts of each kind. */
export const BULK_REMOVE_TEXTS = {
	delete: {
		menu: "table.deleteSelected",
		title: "table.bulkDeleteTitle",
		message: "table.bulkDeleteMessage",
		confirm: "common.delete",
		icon: "delete",
	},
	archive: {
		menu: "table.archiveSelected",
		title: "table.bulkArchiveTitle",
		message: "table.bulkArchiveMessage",
		confirm: "common.archive",
		icon: "archive",
	},
	cancelSeason: {
		menu: "table.cancelSeasonSelected",
		title: "table.bulkCancelSeasonTitle",
		message: "table.bulkCancelSeasonMessage",
		confirm: "table.cancelSeasonConfirm",
		icon: "event_busy",
	},
} as const;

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
			title={t(BULK_REMOVE_TEXTS[kind].title, { entity: entityLabel })}
			maxWidth="max-w-md"
		>
			<p className="text-sm text-text-light">
				{t(BULK_REMOVE_TEXTS[kind].message, { count: String(count), entity: entityLabel })}
			</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
				<Button variant="destructive" onClick={onConfirm}>
					{t(BULK_REMOVE_TEXTS[kind].confirm)}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
