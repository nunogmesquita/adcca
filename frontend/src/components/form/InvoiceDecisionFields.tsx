import type {
	InvoiceAdjustment,
	InvoiceAdjustmentAction,
	InvoiceToSettle,
} from "@/api/adminNotifications";
import { statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatMonth } from "@/utils/dateUtils";
import { money } from "@/utils/money";

/** The admin's pick for one invoice: the action and, when it needs one, the amount being typed. */
export interface InvoiceChoice {
	action: InvoiceAdjustmentAction;
	amount: string;
}

export type InvoiceChoices = Record<string, InvoiceChoice>;

const needsAmount = (choice: InvoiceChoice) =>
	choice.action === "CHANGE_VALUE" || choice.action === "CREDIT";

/** Every invoice starts on KEEP, with the billed amount pre-filled for a change or a credit. */
export function initialInvoiceChoices(invoices: InvoiceToSettle[]): InvoiceChoices {
	return Object.fromEntries(
		invoices.map((i) => [i.invoiceId, { action: "KEEP", amount: String(i.enrollmentAmount) }]),
	);
}

export function invoiceChoicesValid(choices: InvoiceChoices): boolean {
	return Object.values(choices).every(
		(c) => !needsAmount(c) || (c.amount.trim() !== "" && Number(c.amount) >= 0),
	);
}

export function toInvoiceAdjustments(
	invoices: InvoiceToSettle[],
	choices: InvoiceChoices,
): InvoiceAdjustment[] {
	return invoices.map((invoice) => {
		const choice = choices[invoice.invoiceId] ?? { action: "KEEP", amount: "" };
		return needsAmount(choice)
			? { invoiceId: invoice.invoiceId, action: choice.action, amount: Number(choice.amount) }
			: { invoiceId: invoice.invoiceId, action: choice.action };
	});
}

interface InvoiceDecisionFieldsProps {
	invoices: InvoiceToSettle[];
	choices: InvoiceChoices;
	onChange: (choices: InvoiceChoices) => void;
}

/**
 * For each issued invoice that carries a cancelled enrollment: keep it, take the enrollment off it,
 * change its value, or (when paid) credit the parent. Pair with the helpers above.
 */
export function InvoiceDecisionFields({
	invoices,
	choices,
	onChange,
}: Readonly<InvoiceDecisionFieldsProps>) {
	function choose(invoiceId: string, patch: Partial<InvoiceChoice>) {
		onChange({ ...choices, [invoiceId]: { ...choices[invoiceId], ...patch } as InvoiceChoice });
	}

	return (
		<div className="space-y-3">
			{invoices.map((invoice) => {
				const choice = choices[invoice.invoiceId];
				if (!choice) return null;
				const month = formatMonth(invoice.referenceMonth, "long");
				return (
					<div key={invoice.invoiceId} className="space-y-2 rounded-lg border border-border p-3">
						<p className="text-sm font-medium text-on-surface">
							{t("invoiceDecision.invoiceLine", {
								month,
								status: statusLabel("invoice", invoice.status),
								amount: money(invoice.enrollmentAmount),
							})}
						</p>
						<select
							value={choice.action}
							onChange={(e) =>
								choose(invoice.invoiceId, { action: e.target.value as InvoiceAdjustmentAction })
							}
							className="form-input"
							aria-label={t("invoiceDecision.actionLabel", { month })}
						>
							{invoice.allowedActions.map((action) => (
								<option key={action} value={action}>
									{t(`invoiceDecision.action.${action}`)}
								</option>
							))}
						</select>
						{needsAmount(choice) && (
							<input
								type="number"
								step="0.01"
								min="0"
								value={choice.amount}
								onChange={(e) => choose(invoice.invoiceId, { amount: e.target.value })}
								className="form-input w-32"
								aria-label={t("invoiceDecision.amountLabel", { month })}
							/>
						)}
					</div>
				);
			})}
		</div>
	);
}
