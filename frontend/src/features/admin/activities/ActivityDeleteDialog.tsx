import type { AdminActivity } from "@/api/activities";
import { Button, Dialog, DialogFooter } from "@/components/ui";

interface ActivityDeleteDialogProps {
	activity: AdminActivity;
	warning: string | null;
	onConfirm: () => void;
	onForceConfirm: () => void;
	onCancel: () => void;
}

export function ActivityDeleteDialog({
	activity,
	warning,
	onConfirm,
	onForceConfirm,
	onCancel,
}: Readonly<ActivityDeleteDialogProps>) {
	return (
		<Dialog open onClose={onCancel} title="Eliminar atividade" maxWidth="max-w-md">
			{warning ? (
				<>
					<div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
						{warning}
					</div>
					<DialogFooter>
						<Button variant="outline" onClick={onCancel}>
							Cancelar
						</Button>
						<Button variant="destructive" onClick={onForceConfirm}>
							Eliminar mesmo assim
						</Button>
					</DialogFooter>
				</>
			) : (
				<>
					<p className="text-sm text-text-light">
						Tem a certeza que pretende eliminar a atividade{" "}
						<strong>
							{activity.sport} — {activity.level}
						</strong>
						<span>?</span>
					</p>
					<DialogFooter>
						<Button variant="outline" onClick={onCancel}>
							Cancelar
						</Button>
						<Button variant="destructive" onClick={onConfirm}>
							Eliminar
						</Button>
					</DialogFooter>
				</>
			)}
		</Dialog>
	);
}
