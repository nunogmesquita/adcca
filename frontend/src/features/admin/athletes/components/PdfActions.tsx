import { Button, Dialog } from "@/components/ui";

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
		<Dialog open onClose={onClose} title={title} maxWidth="max-w-xs">
			<div className="flex flex-col gap-2">
				<Button
					variant="outline"
					onClick={() => {
						onClose();
						onPrint();
					}}
				>
					Imprimir
				</Button>
				<Button
					variant="primary"
					onClick={() => {
						onClose();
						onDownload();
					}}
				>
					Descarregar PDF
				</Button>
				<button
					type="button"
					onClick={onClose}
					className="mt-1 text-sm text-text-light hover:text-text cursor-pointer"
				>
					Cancelar
				</button>
			</div>
		</Dialog>
	);
}
