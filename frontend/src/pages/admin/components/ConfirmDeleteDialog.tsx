interface ConfirmDeleteDialogProps {
	title: string;
	message: string;
	deleting?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}

/**
 * Generic delete confirmation dialog for admin detail pages.
 */
export function ConfirmDeleteDialog({
	title,
	message,
	deleting = false,
	onConfirm,
	onCancel,
}: Readonly<ConfirmDeleteDialogProps>) {
	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">{title}</h3>
				<p className="mt-3 text-sm text-text-light">{message}</p>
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
						disabled={deleting}
						className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
					>
						{deleting ? "A eliminar..." : "Eliminar"}
					</button>
				</div>
			</div>
		</div>
	);
}
