interface PdfPickerDialogProps {
	title: string;
	onPrint: () => void;
	onDownload: () => void;
	onClose: () => void;
}

export function PdfPickerDialog({
	title,
	onPrint,
	onDownload,
	onClose,
}: Readonly<PdfPickerDialogProps>) {
	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-xs rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-base font-semibold text-gray-800 mb-4">{title}</h3>
				<div className="flex flex-col gap-2">
					<button
						type="button"
						onClick={() => {
							onClose();
							onPrint();
						}}
						className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light cursor-pointer"
					>
						Imprimir
					</button>
					<button
						type="button"
						onClick={() => {
							onClose();
							onDownload();
						}}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 cursor-pointer"
					>
						Descarregar PDF
					</button>
					<button
						type="button"
						onClick={onClose}
						className="mt-1 text-sm text-text-light hover:text-text cursor-pointer"
					>
						Cancelar
					</button>
				</div>
			</div>
		</div>
	);
}
