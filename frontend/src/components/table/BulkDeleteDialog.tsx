import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface BulkDeleteDialogProps {
	count: number;
	entityLabel: string;
	onConfirm: () => void;
	onCancel: () => void;
}

export function BulkDeleteDialog({
	count,
	entityLabel,
	onConfirm,
	onCancel,
}: Readonly<BulkDeleteDialogProps>) {
	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("table.bulkDeleteTitle", { entity: entityLabel })}
			maxWidth="max-w-md"
		>
			<p className="text-sm text-text-light">
				{t("table.bulkDeleteMessage", { count: String(count), entity: entityLabel })}
			</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
				<Button variant="destructive" onClick={onConfirm}>
					{t("common.delete")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
