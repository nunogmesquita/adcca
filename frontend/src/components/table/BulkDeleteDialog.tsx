import { ConfirmDialog } from "@/components/ui";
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

/** Asks before the selected rows are deleted, archived or have their enrolments cancelled. */
export function BulkDeleteDialog({
	count,
	entityLabel,
	kind = "delete",
	onConfirm,
	onCancel,
}: Readonly<BulkDeleteDialogProps>) {
	const texts = BULK_REMOVE_TEXTS[kind];
	return (
		<ConfirmDialog
			open
			title={t(texts.title, { entity: entityLabel })}
			message={t(texts.message, { count: String(count), entity: entityLabel })}
			confirmLabel={t(texts.confirm)}
			onConfirm={onConfirm}
			onCancel={onCancel}
		/>
	);
}
