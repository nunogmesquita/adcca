import { Button, Dialog } from "@/components/ui";
import { t } from "@/i18n";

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
					{t("admin.athletes.pdf.print")}
				</Button>
				<Button
					variant="primary"
					onClick={() => {
						onClose();
						onDownload();
					}}
				>
					{t("admin.athletes.pdf.downloadPdf")}
				</Button>
				<Button
					variant="ghost"
					size="sm"
					className="mt-1 normal-case tracking-normal"
					onClick={onClose}
				>
					{t("common.cancel")}
				</Button>
			</div>
		</Dialog>
	);
}
