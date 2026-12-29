import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	eraseShopOrderBuyer,
	fetchShopOrder,
	type ShopOrderDetail,
	sendShopPickupEmail,
	updateShopOrderStatus,
} from "@/api/shopOrders";
import {
	Alert,
	BackLink,
	Button,
	ConfirmDialog,
	DetailSection,
	LoadingState,
	StatusBadge,
} from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { t } from "@/i18n";
import { formatDate, formatDateTime, lastDayBefore } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { money } from "@/utils/money";
import { OrderStatusSelect } from "../OrderStatusSelect";
import { PickupEmailControl } from "../PickupEmailControl";
import { ShopBuyerSection } from "./ShopBuyerSection";
import { ShopItemsSection } from "./ShopItemsSection";
import { ShopPaymentSection } from "./ShopPaymentSection";
import { shopPaymentStatus } from "./shopOrders.config";

const LIST = "/admin/equipamentos/loja";

/** One Loja order: who bought it, what to hand over, its payment and what is owed back. */
export function ShopOrderDetailPage() {
	const { id = "" } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [detail, setDetail] = useState<ShopOrderDetail | null>(null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [confirming, setConfirming] = useState<"cancel" | "erase" | null>(null);

	const load = useCallback(async () => {
		try {
			setDetail(await fetchShopOrder(id));
		} catch (err) {
			setLoadError(errorMessage(err, t("admin.equipment.notFound")));
		}
	}, [id]);

	useEffect(() => {
		void load();
	}, [load]);

	/** Runs a change that answers with the order as it now is. */
	const change = useCallback(async (action: () => Promise<ShopOrderDetail>) => {
		setBusy(true);
		setError(null);
		try {
			setDetail(await action());
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
		} finally {
			setBusy(false);
			setConfirming(null);
		}
	}, []);

	if (!detail) {
		return (
			<div className="max-w-4xl">
				<BackLink onClick={() => navigate(LIST)}>
					{t("admin.equipment.shopOrders.backLabel")}
				</BackLink>
				{loadError ? <Alert className="mt-4">{loadError}</Alert> : <LoadingState />}
			</div>
		);
	}

	const { order } = detail;
	const paid = order.paidAt !== null;
	const cancelled = order.status === "CANCELLED";
	const open = paid && !cancelled;
	const hasDeliveries = order.items.some((i) => i.delivered);
	// The buyer is still needed while there is something to hand over, give back or be paid.
	const canErase =
		!order.erased &&
		(order.lapsed || cancelled || (paid && order.status === "COMPLETED")) &&
		detail.refunds.every((r) => r.refundedAt !== null);
	const eraseLabel = t("admin.equipment.shopOrders.erase");

	return (
		<AdminDetailPage
			backLabel={t("admin.equipment.shopOrders.backLabel")}
			onBack={() => navigate(LIST)}
			title={t("admin.equipment.shopOrders.orderTitle", { number: order.orderNumber })}
			subtitle={t("admin.equipment.createdAt", { date: formatDateTime(order.createdAt, "—") })}
			error={error}
			extraActions={
				canErase && (
					<Button variant="outline" onClick={() => setConfirming("erase")}>
						{eraseLabel}
					</Button>
				)
			}
			menuActions={
				canErase
					? [
							{
								key: "erase",
								label: eraseLabel,
								icon: "person_remove",
								onSelect: () => setConfirming("erase"),
							},
						]
					: undefined
			}
		>
			<DetailSection title={t("admin.equipment.sectionStatus")}>
				<div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
					{open ? (
						<OrderStatusSelect
							status={order.status}
							hasDeliveries={hasDeliveries}
							disabled={busy}
							onChange={(status) =>
								status === "CANCELLED"
									? setConfirming("cancel")
									: void change(() => updateShopOrderStatus(order.id, status))
							}
						/>
					) : (
						<div className="flex items-center gap-2">
							<span className="text-sm text-text-light">{t("admin.equipment.orderLabel")}</span>
							<StatusBadge kind="equipmentOrder" status={order.status} />
						</div>
					)}
					<div className="flex items-center gap-2">
						<span className="text-sm text-text-light">{t("admin.equipment.paymentLabel")}</span>
						<StatusBadge kind="shopPayment" status={shopPaymentStatus(order)} />
					</div>
					{open && (
						<PickupEmailControl
							lines={order.items}
							emailable={order.buyerEmail !== null}
							sentAt={order.pickupEmailSentAt}
							send={(lineIndexes) => sendShopPickupEmail(order.id, lineIndexes)}
							onSent={load}
						/>
					)}
				</div>
				<StatusNote detail={detail} hasDeliveries={hasDeliveries} />
			</DetailSection>

			<ShopBuyerSection order={order} onUpdate={setDetail} />
			<ShopItemsSection order={order} editable={open} onUpdate={setDetail} />
			<ShopPaymentSection detail={detail} busy={busy} onChange={change} onUpdate={setDetail} />

			<ConfirmDialog
				open={confirming === "cancel"}
				title={t("admin.equipment.shopOrders.cancelTitle", { number: order.orderNumber })}
				message={
					detail.refundable > 0
						? t("admin.equipment.shopOrders.cancelMessage", { amount: money(detail.refundable) })
						: t("admin.equipment.shopOrders.cancelNothingOwed")
				}
				confirmLabel={t("admin.equipment.shopOrders.cancelConfirm")}
				cancelLabel={t("admin.equipment.shopOrders.cancelKeep")}
				loading={busy}
				onConfirm={() => void change(() => updateShopOrderStatus(order.id, "CANCELLED"))}
				onCancel={() => setConfirming(null)}
			/>
			<ConfirmDialog
				open={confirming === "erase"}
				title={t("admin.equipment.shopOrders.eraseTitle")}
				message={t("admin.equipment.shopOrders.eraseMessage")}
				confirmLabel={t("admin.equipment.shopOrders.eraseConfirm")}
				loading={busy}
				onConfirm={() => void change(() => eraseShopOrderBuyer(order.id))}
				onCancel={() => setConfirming(null)}
			/>
		</AdminDetailPage>
	);
}

/** Why the order can't be handled, or not yet. */
function StatusNote({
	detail: { order },
	hasDeliveries,
}: Readonly<{ detail: ShopOrderDetail; hasDeliveries: boolean }>) {
	let note: string | null = null;
	if (order.status === "CANCELLED") note = t("admin.equipment.shopOrders.cancelledNote");
	else if (order.lapsed) note = t("admin.equipment.shopOrders.lapsed");
	else if (!order.paidAt) {
		note = t("admin.equipment.shopOrders.payUntil", {
			date: formatDate(lastDayBefore(order.expiresAt)),
		});
	} else if (hasDeliveries && order.status !== "COMPLETED") {
		note = t("admin.equipment.shopOrders.lockedHint");
	}
	return note && <p className="mt-2 text-xs text-text-light">{note}</p>;
}
