import { MAX_ATTACHMENTS } from "@/api/paymentAttachments";
import { AttachmentList } from "@/components/form";
import { useAttachments } from "@/features/admin/shared/useAttachments";

interface InvoiceAttachmentsProps {
	invoiceId: string;
	/** Called with the new file count whenever the invoice's files change. */
	onCountChange?: (count: number) => void;
}

/** The invoice files (the certified fatura, say) kept with one of the club's invoices to a parent. */
export function InvoiceAttachments({
	invoiceId,
	onCountChange,
}: Readonly<InvoiceAttachmentsProps>) {
	const attachments = useAttachments("invoice", invoiceId, onCountChange);

	return (
		<AttachmentList
			items={attachments.files.map((f) => ({ id: f.id, name: f.fileName, href: f.downloadUrl }))}
			max={MAX_ATTACHMENTS}
			busy={attachments.busy}
			error={attachments.error}
			onAdd={attachments.add}
			onRemove={attachments.remove}
		/>
	);
}
