import { useState } from "react";
import type { PortalInvoiceDetail } from "@/api/parentPortal";
import { eurosWithCents } from "@/components/charts/chartTooltip";
import { buttonClasses } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";

/** How to pay an open invoice: the MB WAY link and the Multibanco reference, with copy buttons. */
export function PaymentInstructions({ detail }: Readonly<{ detail: PortalInvoiceDetail }>) {
	const { multibanco, mbway } = detail;
	if (!multibanco && !mbway) {
		return <p className="text-sm text-on-surface-variant">{t("parent.invoice.noInstruments")}</p>;
	}
	return (
		<div className="space-y-3">
			{mbway && (
				<a
					href={mbway.payLinkUrl}
					target="_blank"
					rel="noopener noreferrer"
					className={buttonClasses("primary", "lg", "w-full")}
				>
					<span aria-hidden="true" className="material-symbols-outlined text-[20px]">
						smartphone
					</span>
					{t("parent.invoice.payWithMbway")}
				</a>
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
						<dd className="text-base font-semibold">{eurosWithCents(multibanco.amount)}</dd>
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
				<button
					type="button"
					aria-label={t("parent.invoice.copy", { what: label.toLowerCase() })}
					onClick={() => {
						void navigator.clipboard
							?.writeText(value.replace(/\s/g, ""))
							.then(() => setCopied(true));
					}}
					className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-dim"
				>
					<span aria-hidden="true" className="material-symbols-outlined text-[20px]">
						{copied ? "check" : "content_copy"}
					</span>
				</button>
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
