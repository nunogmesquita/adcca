import { fetchShopOrders, type ShopOrder } from "@/api/shopOrders";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { StatusBadge, statusLabel } from "@/components/ui";
import type { AdminListConfig } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { shortName } from "@/utils/shortName";

export type ShopOrderSortField =
	| "orderNumber"
	| "buyerName"
	| "totalAmount"
	| "status"
	| "paymentStatus"
	| "createdAt";

/** Orders nobody has paid for, kept apart from the ones to prepare. */
const UNPAID_GROUP = "UNPAID";

const ORDER_STATUSES = [
	"PENDING",
	"AWAITING",
	"PARTIALLY_DELIVERED",
	"COMPLETED",
	"CANCELLED",
] as const;
const PAYMENT_STATUSES = ["PAID", "REFUND_DUE", "REFUNDED", "UNPAID", "LAPSED"] as const;

/** The payment status as shown: an unpaid order that can no longer be paid says so. */
export function shopPaymentStatus(order: ShopOrder): string {
	return order.lapsed ? "LAPSED" : order.paymentStatus;
}

function buyerName(order: ShopOrder): string {
	return order.buyerName ?? t("admin.equipment.shopOrders.noBuyer");
}

function groupOf(order: ShopOrder): string {
	return order.paymentStatus === "UNPAID" && order.status !== "CANCELLED"
		? UNPAID_GROUP
		: order.status;
}

export const shopOrderExportColumns: ExportColumn[] = [
	{ key: "orderNumber", label: t("admin.equipment.shopOrders.columns.number") },
	{ key: "buyerName", label: t("admin.equipment.shopOrders.columns.buyer") },
	{ key: "buyerEmail", label: t("admin.equipment.shopOrders.columns.email") },
	{ key: "buyerPhone", label: t("admin.equipment.shopOrders.columns.phone") },
	{ key: "items", label: t("admin.equipment.shopOrders.columns.items") },
	{ key: "totalAmount", label: t("admin.equipment.ordersColumns.total") },
	{ key: "status", label: t("admin.equipment.ordersColumns.status") },
	{ key: "paymentStatus", label: t("admin.equipment.ordersColumns.payment") },
	{ key: "createdAt", label: t("admin.equipment.ordersColumns.date") },
];

export const shopOrdersConfig: AdminListConfig<ShopOrder, ShopOrderSortField> = {
	fetchFn: () => fetchShopOrders(),
	columns: [
		{
			key: "orderNumber",
			label: t("admin.equipment.shopOrders.columns.number"),
			toggleable: false,
		},
		{
			key: "buyerName",
			card: "subtitle",
			label: t("admin.equipment.shopOrders.columns.buyer"),
		},
		{ key: "totalAmount", card: "amount", label: t("admin.equipment.ordersColumns.total") },
		{ key: "status", card: "badge", label: t("admin.equipment.ordersColumns.status") },
		{ key: "paymentStatus", card: "badge", label: t("admin.equipment.ordersColumns.payment") },
		{ key: "createdAt", card: "hidden", label: t("admin.equipment.ordersColumns.date") },
	],
	grouping: {
		of: groupOf,
		column: "status",
		groups: [
			...ORDER_STATUSES.map((status) => ({
				key: status,
				label: statusLabel("equipmentOrder", status),
				tone:
					status === "COMPLETED"
						? ("success" as const)
						: status === "CANCELLED"
							? ("neutral" as const)
							: ("warning" as const),
				collapsed: status === "COMPLETED" || status === "CANCELLED",
			})),
			{
				key: UNPAID_GROUP,
				label: t("admin.equipment.shopOrders.unpaidGroup"),
				tone: "neutral",
				collapsed: true,
			},
		],
		summary: (orders) => money(orders.reduce((sum, o) => sum + o.totalAmount, 0)),
	},
	defaultSortField: "createdAt",
	defaultSortDir: "desc",
	searchPlaceholder: t("admin.equipment.shopOrders.searchPlaceholder"),
	filters: [
		{
			key: "status",
			label: t("admin.equipment.ordersFilters.status"),
			placeholder: t("admin.equipment.ordersFilters.statusAll"),
			options: ORDER_STATUSES.map((value) => ({
				value,
				label: statusLabel("equipmentOrder", value),
			})),
		},
		{
			key: "paymentStatus",
			label: t("admin.equipment.ordersFilters.payment"),
			placeholder: t("admin.equipment.ordersFilters.paymentAll"),
			options: PAYMENT_STATUSES.map((value) => ({
				value,
				label: statusLabel("shopPayment", value),
			})),
		},
	],
	matchesSearch: (order, q) =>
		matchesWords(q, order.orderNumber, order.buyerName, order.buyerEmail, order.buyerPhone),
	matchesFilter: (order, key, value) =>
		key === "status" ? order.status === value : shopPaymentStatus(order) === value,
	getSortValue: (order, field) => {
		switch (field) {
			case "totalAmount":
				return order.totalAmount.toFixed(2).padStart(12, "0");
			case "paymentStatus":
				return shopPaymentStatus(order);
			case "buyerName":
				return order.buyerName ?? "";
			case "createdAt":
				return order.createdAt ?? "";
			default:
				return order[field];
		}
	},
	exportColumns: shopOrderExportColumns,
	exportMapper: (order) => ({
		orderNumber: order.orderNumber,
		buyerName: buyerName(order),
		buyerEmail: order.buyerEmail ?? "",
		buyerPhone: order.buyerPhone ?? "",
		items: order.items
			.map((i) => `${i.name}${i.size ? ` (${i.size})` : ""} x${i.quantity}`)
			.join(", "),
		totalAmount: money(order.totalAmount),
		status: statusLabel("equipmentOrder", order.status),
		paymentStatus: statusLabel("shopPayment", shopPaymentStatus(order)),
		createdAt: formatDate(order.createdAt, "—"),
	}),
};

export function renderShopOrderCell(order: ShopOrder, field: ShopOrderSortField) {
	switch (field) {
		case "orderNumber":
			return <span className="font-medium text-on-surface">{order.orderNumber}</span>;
		case "buyerName":
			return order.buyerName ? shortName(order.buyerName) : buyerName(order);
		case "totalAmount":
			return <span className="font-medium">{money(order.totalAmount)}</span>;
		case "status":
			return <StatusBadge kind="equipmentOrder" status={order.status} />;
		case "paymentStatus":
			return <StatusBadge kind="shopPayment" status={shopPaymentStatus(order)} />;
		case "createdAt":
			return <span className="text-text-light">{formatDate(order.createdAt, "—")}</span>;
	}
}
