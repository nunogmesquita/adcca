import type { EnrollmentSubmissionAdmin } from "@/api/admin.ts";

interface EnrollmentDeleteDialogProps {
	enrollment: EnrollmentSubmissionAdmin;
	onConfirm: () => void;
	onCancel: () => void;
}

export function EnrollmentDeleteDialog({
	enrollment,
	onConfirm,
	onCancel,
}: Readonly<EnrollmentDeleteDialogProps>) {
	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">Eliminar inscrição</h3>

				<p className="mt-3 text-sm text-text-light">
					Tem a certeza que pretende eliminar a inscrição de{" "}
					<strong>{enrollment.athlete.name}</strong>?
				</p>
				<p className="mt-1 text-xs text-text-light">
					Esta ação irá remover todas as atividades associadas a esta inscrição.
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
			</div>
		</div>
	);
}
