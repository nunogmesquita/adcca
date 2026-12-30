import type { EquipmentOrderResponse } from "@/api/equipment";
import { statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { money } from "@/utils/money";

/** What becomes of an order, from the club or from the Loja, in the order it happens. */
export const ORDER_STATUSES = [
	"PENDING",
	"AWAITING",
	"PARTIALLY_DELIVERED",
	"COMPLETED",
	"CANCELLED",
] as const;

const FINISHED: Partial<Record<string, "success" | "neutral">> = {
	COMPLETED: "success",
	CANCELLED: "neutral",
};

/** The statuses to filter by. */
export const orderStatusOptions = ORDER_STATUSES.map((value) => ({
	value,
	label: statusLabel("equipmentOrder", value),
}));

/** A list's sections, one per status; there is nothing left to do in the finished ones, so they start folded. */
export const orderStatusGroups = ORDER_STATUSES.map((key) => ({
	key,
	label: statusLabel("equipmentOrder", key),
	tone: FINISHED[key] ?? ("warning" as const),
	collapsed: key in FINISHED,
}));

/** The columns every list of orders ends with. */
export const orderColumns = [
	{ key: "totalAmount", card: "amount", label: t("admin.equipment.ordersColumns.total") },
	{ key: "status", card: "badge", label: t("admin.equipment.ordersColumns.status") },
	{ key: "paymentStatus", card: "badge", label: t("admin.equipment.ordersColumns.payment") },
	{ key: "createdAt", card: "hidden", label: t("admin.equipment.ordersColumns.date") },
] as const;

/** What a section's orders come to. */
export function ordersTotal(orders: readonly { totalAmount: number }[]): string {
	return money(orders.reduce((sum, order) => sum + order.totalAmount, 0));
}

/** "Camisola (M) x2, Mochila x1" */
export function orderedText(
	items: readonly { name: string; size?: string | null; quantity: number }[],
): string {
	return items.map((item) => `${itemName(item)} x${item.quantity}`).join(", ");
}

/** An ordered article with its size, if it has one: "Camisola (M)". */
export function itemName({ name, size }: { name: string; size?: string | null }): string {
	return size ? `${name} (${size})` : name;
}

/** Who an order is for: an athlete, a coach or the name written on it. */
export function recipientOf(
	order: Pick<EquipmentOrderResponse, "athleteName" | "coachName" | "recipientName">,
): string {
	return order.athleteName ?? order.coachName ?? order.recipientName ?? "—";
}
