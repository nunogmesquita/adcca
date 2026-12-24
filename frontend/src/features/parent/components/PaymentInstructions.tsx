import { useState } from "react";
import type { PortalInvoiceDetail } from "@/api/parentPortal";
import { ButtonLink, EmptyState, Icon, IconButton } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";

/** How to pay an open invoice: our payment page or, while invoices don't use it, the MB WAY link and the reference. */
export function PaymentInstructions({ detail }: Readonly<{ detail: PortalInvoiceDetail }>) {
	const { multibanco, mbway, paymentToken } = detail;
	if (paymentToken) {
		return (
			<ButtonLink to={`/pagar/${paymentToken}`} size="lg" className="w-full">
				{t("parent.invoice.pay")}
			</ButtonLink>
		);
	}
	if (!multibanco && !mbway) {
		return <EmptyState variant="section" message={t("parent.invoice.noInstruments")} />;
	}
	return (
		<div className="space-y-3">
			{mbway && (
				<ButtonLink to={mbway.payLinkUrl} size="lg" className="w-full">
					<Icon name="smartphone" />
					{t("parent.invoice.payWithMbway")}
				</ButtonLink>
			)}
			{multibanco && (
				<div className="rounded-lg border border-border p-3">
					<p className="mb-2 text-sm font-semibold text-on-surface">
						{t("parent.invoice.multibanco")}
					</p>
					<dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1">
						<CopyRow label={t("parent.invoice.entity")} value={multibanco.entity} />
						<CopyRow label={t("parent.invoice.reference")} value={multibanco.reference} />
						<dt className="text-sm text-text-light">{t("parent.invoice.amount")}</dt>
						<dd className="text-base font-semibold">{money(multibanco.amount)}</dd>
						<span />
					</dl>
					{multibanco.expiresAt && (
						<p className="mt-2 text-xs text-text-light">
							{t("parent.invoice.validUntil", {
								date: formatDate(lastPayableDay(multibanco.expiresAt)),
							})}
						</p>
					)}
				</div>
			)}
		</div>
	);
}

function CopyRow({ label, value }: Readonly<{ label: string; value: string | null }>) {
	const [copied, setCopied] = useState(false);
	if (!value) return null;
	return (
		<>
			<dt className="text-sm text-text-light">{label}</dt>
			<dd className="text-base font-semibold tabular-nums">{value}</dd>
			<dd>
				<IconButton
					icon={copied ? "check" : "content_copy"}
					label={t("parent.invoice.copy", { what: label.toLowerCase() })}
					size="md"
					onClick={() => {
						void navigator.clipboard
							?.writeText(value.replace(/\s/g, ""))
							.then(() => setCopied(true));
					}}
				/>
			</dd>
		</>
	);
}

/** An instrument expires at the start of the day after its last payable day. */
function lastPayableDay(expiresAt: string): string {
	return new Date(new Date(expiresAt).getTime() - 1000).toLocaleDateString("sv-SE", {
		timeZone: "Europe/Lisbon",
	});
}
