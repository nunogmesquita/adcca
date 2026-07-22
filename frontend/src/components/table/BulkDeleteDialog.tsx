import { Button, Dialog, DialogFooter } from "@/components/ui";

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
		<Dialog open onClose={onCancel} title={`Eliminar ${entityLabel}`} maxWidth="max-w-md">
			<p className="text-sm text-text-light">
				Tem a certeza que pretende eliminar{" "}
				<strong>
					{count} {entityLabel}
				</strong>
				<span>? Esta ação não pode ser desfeita.</span>
			</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					Cancelar
				</Button>
				<Button variant="destructive" onClick={onConfirm}>
					Eliminar
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
