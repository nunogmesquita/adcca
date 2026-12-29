import { useState } from "react";
import {
	markShopRefundDone,
	recordShopReturn,
	type ShopOrderDetail,
	type ShopRefund,
} from "@/api/shopOrders";
import { Field } from "@/components/form";
import {
	Button,
	ConfirmDialog,
	DetailField,
	DetailSection,
	EditDialog,
	EmptyState,
	useSectionEdit,
} from "@/components/ui";
import { PaymentInstrumentList } from "@/features/admin/shared/PaymentInstrumentList";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { money } from "@/utils/money";

interface ShopPaymentSectionProps {
	detail: ShopOrderDetail;
	busy: boolean;
	/** Runs a change that answers with the order as it now is. */
	onChange: (action: () => Promise<ShopOrderDetail>) => Promise<void>;
	onUpdate: (detail: ShopOrderDetail) => void;
}

const EMPTY_RETURN = { amount: "", reason: "" };

/** How the order was paid and what is owed back; the club pays refunds by hand and ticks them here. */
export function ShopPaymentSection({
	detail,
	busy,
	onChange,
	onUpdate,
}: Readonly<ShopPaymentSectionProps>) {
	const { order, payments, refunds, refundable } = detail;
	const [marking, setMarking] = useState<ShopRefund | null>(null);
	const back = useSectionEdit(EMPTY_RETURN);
	const [error, setError] = useState<string | null>(null);
	const { draft } = back;
	const amount = Number(draft?.amount.replace(",", "."));
	const valid = draft !== null && amount > 0 && amount <= refundable && draft.reason.trim() !== "";
	const canReturn = order.paidAt !== null && order.status !== "CANCELLED" && refundable > 0;

	async function saveReturn(): Promise<boolean> {
		if (!draft || !valid) return false;
		setError(null);
		try {
			onUpdate(await recordShopReturn(order.id, amount, draft.reason.trim()));
			return true;
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
			return false;
		}
	}

	return (
		<DetailSection
			title={t("admin.equipment.shopOrders.sectionPayment")}
			action={
				canReturn && (
					<Button variant="outline" size="sm" onClick={back.open}>
						{t("admin.equipment.shopOrders.recordReturn")}
					</Button>
				)
			}
		>
			<div className="space-y-4">
				<div className="grid grid-cols-2 gap-4">
					<DetailField
						label={t("admin.equipment.shopOrders.total")}
						value={money(order.totalAmount)}
					/>
					{order.paidAt && (
						<DetailField
							label={t("admin.equipment.shopOrders.paidAt")}
							value={formatDateTime(order.paidAt)}
						/>
					)}
				</div>
				{payments.length > 0 ? (
					<div className="text-sm">
						<PaymentInstrumentList payments={payments} />
					</div>
				) : (
					<EmptyState variant="section" message={t("admin.equipment.shopOrders.noPayments")} />
				)}
				{refunds.length > 0 && (
					<div>
						<h3 className="text-sm font-semibold text-on-surface">
							{t("admin.equipment.shopOrders.refundsTitle")}
						</h3>
						<ul className="divide-y divide-border">
							{refunds.map((refund) => (
								<li
									key={refund.id}
									className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
								>
									<div>
										<p className="font-medium text-on-surface">
											{refund.refundedAt
												? t("admin.equipment.shopOrders.refundDone", {
														amount: money(refund.amount),
														date: formatDate(refund.refundedAt),
													})
												: t("admin.equipment.shopOrders.refundDue", {
														amount: money(refund.amount),
													})}
										</p>
										<p className="text-xs text-text-light">{refund.reason}</p>
									</div>
									{!refund.refundedAt && (
										<Button
											variant="outline"
											size="sm"
											disabled={busy}
											onClick={() => setMarking(refund)}
										>
											{t("admin.equipment.shopOrders.markRefunded")}
										</Button>
									)}
								</li>
							))}
						</ul>
					</div>
				)}
			</div>

			<ConfirmDialog
				open={marking !== null}
				variant="primary"
				title={t("admin.equipment.shopOrders.markTitle", { amount: money(marking?.amount ?? 0) })}
				message={t("admin.equipment.shopOrders.markMessage")}
				confirmLabel={t("admin.equipment.shopOrders.markConfirm")}
				loading={busy}
				onConfirm={async () => {
					if (marking) await onChange(() => markShopRefundDone(marking.id));
					setMarking(null);
				}}
				onCancel={() => setMarking(null)}
			/>
			<EditDialog
				open={back.isOpen}
				title={t("admin.equipment.shopOrders.recordReturn")}
				description={t("admin.equipment.shopOrders.returnHint", { amount: money(refundable) })}
				dirty={back.dirty}
				error={error}
				saveDisabled={!valid}
				onSave={saveReturn}
				onClose={() => {
					back.close();
					setError(null);
				}}
			>
				{draft && (
					<div className="grid gap-4">
						<Field
							label={t("admin.equipment.shopOrders.returnAmount")}
							value={draft.amount}
							required
							inputMode="decimal"
							placeholder="0,00"
							onChange={(value) => back.setDraft({ ...draft, amount: value })}
						/>
						<Field
							label={t("admin.equipment.shopOrders.returnReason")}
							value={draft.reason}
							required
							maxLength={500}
							placeholder={t("admin.equipment.shopOrders.returnReasonPlaceholder")}
							onChange={(reason) => back.setDraft({ ...draft, reason })}
						/>
					</div>
				)}
			</EditDialog>
		</DetailSection>
	);
}
