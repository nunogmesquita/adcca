import type { FeriasPaymentPreview as Preview } from "@/api/adminFeriasDesportivas";
import { t } from "@/i18n";
import { formatDayShort } from "@/utils/dateUtils";
import { money } from "@/utils/money";

function Row({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="flex justify-between gap-4 text-sm">
			<span className="text-text-muted">{label}</span>
			<span className="font-medium tabular-nums text-on-surface">{value}</span>
		</div>
	);
}

/**
 * What a change to a Férias booking does to the family's payments, shown before the admin confirms:
 * the total before and after, what was paid, and what the family is asked for or given back.
 */
export function FeriasPaymentPreview({ preview }: Readonly<{ preview: Preview }>) {
	return (
		<div className="mt-3 space-y-2 border border-outline bg-surface-dim p-3">
			<Row
				label={t("admin.feriasDesportivas.preview.total")}
				value={`${money(preview.oldTotal)} → ${money(preview.newTotal)}`}
			/>
			{preview.paid > 0 && (
				<Row label={t("admin.feriasDesportivas.preview.paid")} value={money(preview.paid)} />
			)}
			{preview.unpaidAfter !== preview.unpaidBefore && (
				<Row
					label={t("admin.feriasDesportivas.preview.unpaid")}
					value={`${money(preview.unpaidBefore)} → ${money(preview.unpaidAfter)}`}
				/>
			)}
			{preview.newInvoice > 0 && (
				<Row
					label={t("admin.feriasDesportivas.preview.newInvoice")}
					value={money(preview.newInvoice)}
				/>
			)}
			{preview.refund > 0 && (
				<Row label={t("admin.feriasDesportivas.preview.refund")} value={money(preview.refund)} />
			)}
			{preview.fullDays.length > 0 ? (
				<p role="alert" className="text-sm text-status-danger-text">
					{t("admin.feriasDesportivas.preview.fullDays", {
						days: preview.fullDays.map(formatDayShort).join(", "),
					})}
				</p>
			) : (
				<p className="text-xs text-text-muted">{t("admin.feriasDesportivas.preview.emailNote")}</p>
			)}
		</div>
	);
}
