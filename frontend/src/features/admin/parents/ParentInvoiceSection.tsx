import { useEffect, useState } from "react";
import {
	fetchInvoiceDetail,
	fetchInvoicesByParent,
	type InvoiceDetail,
	type InvoiceListItem,
	resendInvoiceEmail,
} from "@/api/invoices";
import { Badge } from "@/components/ui";

interface ParentInvoiceSectionProps {
	parentId: string;
}

export function ParentInvoiceSection({ parentId }: Readonly<ParentInvoiceSectionProps>) {
	const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [detail, setDetail] = useState<InvoiceDetail | null>(null);

	useEffect(() => {
		fetchInvoicesByParent(parentId)
			.then(setInvoices)
			.catch(() => setInvoices([]))
			.finally(() => setLoading(false));
	}, [parentId]);

	async function handleExpand(invoiceId: string) {
		if (expandedId === invoiceId) {
			setExpandedId(null);
			setDetail(null);
			return;
		}
		setExpandedId(invoiceId);
		const data = await fetchInvoiceDetail(invoiceId);
		setDetail(data);
	}

	async function handleResend(invoiceId: string) {
		await resendInvoiceEmail(invoiceId);
	}

	if (loading) {
		return <p className="text-sm text-text-light">A carregar faturas...</p>;
	}

	if (invoices.length === 0) {
		return <p className="text-sm text-text-light">Nenhuma fatura registada.</p>;
	}

	return (
		<div className="space-y-2">
			{invoices.map((inv) => (
				<div key={inv.id} className="rounded-lg border border-border bg-white overflow-hidden">
					<button
						type="button"
						onClick={() => handleExpand(inv.id)}
						className="w-full flex items-center justify-between px-4 py-3 hover:bg-bg-light cursor-pointer"
					>
						<div className="flex items-center gap-3">
							<span className="text-sm font-medium text-gray-800">
								{formatMonth(inv.referenceMonth)}
							</span>
							<InvoiceStatusBadge status={inv.status} />
						</div>
						<div className="flex items-center gap-3">
							<span className="text-sm font-semibold text-gray-800">
								{inv.netAmount.toFixed(2)} EUR
							</span>
							<span className="text-xs text-text-light">{expandedId === inv.id ? "▲" : "▼"}</span>
						</div>
					</button>

					{expandedId === inv.id && detail && (
						<div className="border-t border-border px-4 py-4 space-y-3">
							<div className="space-y-1">
								{detail.lineItems.map((item, idx) => (
									<div key={item.id ?? idx} className="flex justify-between text-sm">
										<span className="text-gray-600">{item.description}</span>
										<span className="text-gray-800">{item.amount.toFixed(2)} EUR</span>
									</div>
								))}
							</div>
							{detail.creditApplied > 0 && (
								<div className="flex justify-between text-sm text-green-700">
									<span>Crédito aplicado</span>
									<span>-{detail.creditApplied.toFixed(2)} EUR</span>
								</div>
							)}
							<div className="flex justify-between text-sm font-semibold border-t border-border/50 pt-2">
								<span>Total</span>
								<span>{detail.netAmount.toFixed(2)} EUR</span>
							</div>
							<div className="flex items-center gap-2 pt-2">
								{inv.payLinkUrl && (
									<a
										href={inv.payLinkUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="text-xs text-primary hover:underline"
									>
										Link de pagamento
									</a>
								)}
								{(inv.status === "SENT" || inv.status === "OVERDUE") && (
									<button
										type="button"
										onClick={() => handleResend(inv.id)}
										className="text-xs text-text-light hover:text-primary cursor-pointer"
									>
										Reenviar email
									</button>
								)}
								{inv.paidAt && (
									<span className="text-xs text-text-light">
										Pago em {new Date(inv.paidAt).toLocaleDateString("pt-PT")}
									</span>
								)}
							</div>
						</div>
					)}
				</div>
			))}
		</div>
	);
}

function InvoiceStatusBadge({ status }: Readonly<{ status: string }>) {
	const variants: Record<string, "green" | "amber" | "red" | "gray"> = {
		PAID: "green",
		SENT: "amber",
		OVERDUE: "red",
		DRAFT: "gray",
		CANCELLED: "gray",
		SUSPENDED: "gray",
	};
	const labels: Record<string, string> = {
		PAID: "Pago",
		SENT: "Enviado",
		OVERDUE: "Em atraso",
		DRAFT: "Rascunho",
		CANCELLED: "Cancelado",
		SUSPENDED: "Suspenso",
	};
	return <Badge variant={variants[status] ?? "gray"}>{labels[status] ?? status}</Badge>;
}

function formatMonth(referenceMonth: string): string {
	const [year, month] = referenceMonth.split("-");
	const months = [
		"Jan",
		"Fev",
		"Mar",
		"Abr",
		"Mai",
		"Jun",
		"Jul",
		"Ago",
		"Set",
		"Out",
		"Nov",
		"Dez",
	];
	return `${months[Number(month) - 1]} ${year}`;
}
