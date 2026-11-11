import { Link } from "react-router";
import type { PortalInvoiceSummary } from "@/api/parentPortal";
import { eurosWithCents } from "@/components/charts/chartTooltip";
import { buttonClasses } from "@/components/ui";
import { formatReferenceMonth } from "@/features/admin/shared/InvoiceStatusBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { invoicePath } from "../portalLinks";

/**
 * The family's unpaid total. A single invoice is paid from here; with several, each is paid on its
 * own, so the button leads to the list instead of to one of them.
 */
export function AmountDueCard({ unpaid }: Readonly<{ unpaid: readonly PortalInvoiceSummary[] }>) {
	const total = unpaid.reduce((sum, invoice) => sum + invoice.netAmount, 0);
	const oldest = [...unpaid].sort((a, b) => a.referenceMonth.localeCompare(b.referenceMonth))[0];
	return (
		<section
			aria-labelledby="due-title"
			className="rounded-xl border border-border bg-surface p-4 sm:p-5"
		>
			<h2 id="due-title" className="text-sm font-medium text-text-light">
				{t("parent.home.due")}
			</h2>
			<p className="mt-1 font-display text-5xl font-extrabold leading-none text-on-surface">
				{eurosWithCents(total)}
			</p>
			{oldest ? (
				<>
					<p className="mt-2 text-sm text-on-surface-variant">
						{unpaid.length > 1
							? t("parent.home.dueMany", { count: unpaid.length })
							: oldest.dueDate
								? t("parent.home.dueOne", {
										month: formatReferenceMonth(oldest.referenceMonth),
										date: formatDate(oldest.dueDate),
									})
								: t("parent.home.dueOneNoDate", {
										month: formatReferenceMonth(oldest.referenceMonth),
									})}
					</p>
					<div className="mt-4 flex gap-2">
						{unpaid.length > 1 ? (
							<Link
								to="/encarregado/pagamentos"
								className={buttonClasses("primary", "md", "flex-1")}
							>
								{t("parent.home.seeUnpaid")}
							</Link>
						) : (
							<>
								<Link
									to={invoicePath(oldest.id)}
									className={buttonClasses("primary", "md", "flex-1")}
								>
									{t("parent.home.pay")}
								</Link>
								<Link
									to="/encarregado/pagamentos"
									className={buttonClasses("outline", "md", "flex-1")}
								>
									{t("parent.home.seeInvoice")}
								</Link>
							</>
						)}
					</div>
				</>
			) : (
				<p className="mt-2 text-sm text-on-surface-variant">{t("parent.home.nothingDue")}</p>
			)}
		</section>
	);
}
