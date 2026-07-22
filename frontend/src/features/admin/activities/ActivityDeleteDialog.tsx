import type { AdminActivity } from "@/api/activities";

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
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">Eliminar atividade</h3>

				{warning ? (
					<>
						<div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
							{warning}
						</div>
						<div className="mt-5 flex justify-end gap-3">
							<button
								type="button"
								onClick={onCancel}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={onForceConfirm}
								className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
							>
								Eliminar mesmo assim
							</button>
						</div>
					</>
				) : (
					<>
						<p className="mt-3 text-sm text-text-light">
							Tem a certeza que pretende eliminar a atividade{" "}
							<strong>
								{activity.sport} — {activity.level}
							</strong>
							<span>?</span>
						</p>
						<div className="mt-5 flex justify-end gap-3">
							<button
								type="button"
								onClick={onCancel}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={onConfirm}
								className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
							>
								Eliminar
							</button>
						</div>
					</>
				)}
			</div>
		</div>
	);
}
