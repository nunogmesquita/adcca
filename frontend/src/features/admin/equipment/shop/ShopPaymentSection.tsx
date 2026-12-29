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
	EmptyState,
	SectionEditDialog,
	useSectionEdit,
} from "@/components/ui";
import { PaymentInstrumentList } from "@/features/admin/shared/PaymentInstrumentList";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/dateUtils";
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
	const { draft } = back;
	const amount = Number(draft?.amount.replace(",", "."));
	const valid = draft !== null && amount > 0 && amount <= refundable && draft.reason.trim() !== "";
	const canReturn = order.paidAt !== null && order.status !== "CANCELLED" && refundable > 0;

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
			<SectionEditDialog
				edit={back}
				title={t("admin.equipment.shopOrders.recordReturn")}
				description={t("admin.equipment.shopOrders.returnHint", { amount: money(refundable) })}
				submitDisabled={!valid}
				onSave={async ({ reason }) =>
					onUpdate(await recordShopReturn(order.id, amount, reason.trim()))
				}
			>
				{(draft, setDraft) => (
					<div className="grid gap-4">
						<Field
							label={t("admin.equipment.shopOrders.returnAmount")}
							value={draft.amount}
							required
							inputMode="decimal"
							placeholder="0,00"
							onChange={(value) => setDraft({ ...draft, amount: value })}
						/>
						<Field
							label={t("admin.equipment.shopOrders.returnReason")}
							value={draft.reason}
							required
							maxLength={500}
							placeholder={t("admin.equipment.shopOrders.returnReasonPlaceholder")}
							onChange={(reason) => setDraft({ ...draft, reason })}
						/>
					</div>
				)}
			</SectionEditDialog>
		</DetailSection>
	);
}
