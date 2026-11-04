import { useState } from "react";
import { Link } from "react-router";
import {
	downloadPortalInvoicePdf,
	fetchPortalCredits,
	fetchPortalInvoices,
	fetchPortalSeasons,
	type PortalInvoiceSummary,
} from "@/api/parentPortal";
import { eurosWithCents } from "@/components/charts/chartTooltip";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import {
	formatReferenceMonth,
	InvoiceStatusBadge,
} from "@/features/admin/shared/InvoiceStatusBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { usePortalData } from "../hooks/usePortalData";
import { useParentPortal } from "../layout/ParentPortalContext";
import { invoicePath } from "../portalLinks";

const UNPAID = new Set(["SENT", "OVERDUE"]);

/** Pagamentos: a season's invoices, unpaid first, with receipts, and the family's credit. */
export function ParentPaymentsPage() {
	const { me } = useParentPortal();
	const seasons = usePortalData(fetchPortalSeasons, []);
	const [season, setSeason] = useState<string | undefined>(me.activeSeason ?? undefined);
	const invoices = usePortalData(() => fetchPortalInvoices(season), [season]);
	const credits = usePortalData(fetchPortalCredits, []);

	const list = invoices.status === "ready" ? invoices.data : [];
	const unpaid = list.filter((i) => UNPAID.has(i.status));
	const paid = list.filter((i) => i.status === "PAID");
	const others = list.filter((i) => !UNPAID.has(i.status) && i.status !== "PAID");

	return (
		<div className="max-w-3xl space-y-4 sm:space-y-6">
			<PageHeader
				title={t("parent.payments.title")}
				actions={
					seasons.status === "ready" && seasons.data.seasons.length > 1 ? (
						<label className="flex flex-col gap-1 text-xs text-text-light">
							{t("parent.common.season")}
							<select
								className="form-input h-10 py-0"
								value={season ?? ""}
								onChange={(e) => setSeason(e.target.value || undefined)}
							>
								{seasons.data.seasons.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
							</select>
						</label>
					) : undefined
				}
			/>
			{invoices.status !== "ready" ? (
				<Panel
					title={t("parent.payments.title")}
					status={invoices.status}
					onRetry={invoices.reload}
				/>
			) : list.length === 0 ? (
				<EmptyState message={t("parent.payments.empty")} variant="card" />
			) : (
				<>
					<InvoiceGroup title={t("parent.payments.open")} invoices={unpaid} />
					<InvoiceGroup title={t("parent.payments.paid")} invoices={paid} />
					<InvoiceGroup title={t("parent.payments.others")} invoices={others} />
				</>
			)}
			{credits.status === "ready" && credits.data.available > 0 && (
				<section className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3.5">
					<span className="flex-1">
						<span className="block font-medium text-on-surface">{t("parent.payments.credit")}</span>
						<span className="block text-xs text-text-light">{t("parent.payments.creditHint")}</span>
					</span>
					<span className="font-display text-2xl font-extrabold">
						{eurosWithCents(credits.data.available)}
					</span>
				</section>
			)}
		</div>
	);
}

function InvoiceGroup({
	title,
	invoices,
}: Readonly<{ title: string; invoices: readonly PortalInvoiceSummary[] }>) {
	if (invoices.length === 0) return null;
	return (
		<section className="space-y-2">
			<h2 className="text-base font-semibold text-on-surface">{title}</h2>
			<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
				{invoices.map((invoice) => (
					<InvoiceRow key={invoice.id} invoice={invoice} />
				))}
			</ul>
		</section>
	);
}

function InvoiceRow({ invoice }: Readonly<{ invoice: PortalInvoiceSummary }>) {
	const month = formatReferenceMonth(invoice.referenceMonth);
	const detail =
		invoice.status === "PAID"
			? t("parent.payments.paidOn", { date: formatDate(invoice.paidAt) })
			: invoice.dueDate
				? t("parent.payments.payBy", { date: formatDate(invoice.dueDate) })
				: "";
	return (
		<li className="flex items-center gap-3 px-4 py-3">
			<Link to={invoicePath(invoice.id)} className="min-w-0 flex-1 hover:underline">
				<span className="flex items-center gap-2 font-medium text-on-surface">
					{month}
					{invoice.offCycle && (
						<span className="text-xs font-normal text-text-light">
							{t("parent.payments.offCycle")}
						</span>
					)}
				</span>
				<span className="block text-xs text-text-light">{detail}</span>
			</Link>
			<InvoiceStatusBadge status={invoice.status} />
			<span className="font-semibold tabular-nums">{eurosWithCents(invoice.netAmount)}</span>
			{invoice.hasReceipt && (
				<button
					type="button"
					aria-label={t("parent.payments.receipt", { month })}
					onClick={() => void downloadPortalInvoicePdf(invoice.id, "receipt")}
					className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-dim"
				>
					<span aria-hidden="true" className="material-symbols-outlined text-[22px]">
						receipt
					</span>
				</button>
			)}
		</li>
	);
}
