import type { EquipmentOrderResponse } from "@/api/equipment";
import { fetchAllEquipmentOrders } from "@/api/equipment";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { shortName } from "@/utils/shortName";
import type { AdminListConfig } from "../shared/useAdminList";

export type EquipmentOrderSortField =
	| "athleteName"
	| "parentName"
	| "totalAmount"
	| "status"
	| "paymentStatus"
	| "createdAt";

/** Display name for an order recipient (athlete > coach > recipientName) */
function getRecipientName(order: EquipmentOrderResponse): string {
	return order.athleteName ?? order.coachName ?? order.recipientName ?? "—";
}

export const equipmentOrdersConfig: AdminListConfig<
	EquipmentOrderResponse,
	EquipmentOrderSortField
> = {
	fetchFn: (season) => fetchAllEquipmentOrders({ season }),
	columns: [
		{ key: "athleteName", label: t("admin.equipment.ordersColumns.recipient"), toggleable: false },
		{ key: "parentName", card: "hidden", label: t("admin.equipment.ordersColumns.parent") },
		{ key: "totalAmount", card: "amount", label: t("admin.equipment.ordersColumns.total") },
		{ key: "status", card: "badge", label: t("admin.equipment.ordersColumns.status") },
		{ key: "paymentStatus", card: "badge", label: t("admin.equipment.ordersColumns.payment") },
		{ key: "createdAt", card: "hidden", label: t("admin.equipment.ordersColumns.date") },
	],
	grouping: {
		of: (order) => order.status,
		column: "status",
		groups: [
			{ key: "PENDING", label: statusLabel("equipmentOrder", "PENDING"), tone: "warning" },
			{ key: "AWAITING", label: statusLabel("equipmentOrder", "AWAITING"), tone: "warning" },
			{
				key: "PARTIALLY_DELIVERED",
				label: statusLabel("equipmentOrder", "PARTIALLY_DELIVERED"),
				tone: "warning",
			},
			{
				key: "COMPLETED",
				label: statusLabel("equipmentOrder", "COMPLETED"),
				tone: "success",
				collapsed: true,
			},
			{
				key: "CANCELLED",
				label: statusLabel("equipmentOrder", "CANCELLED"),
				tone: "neutral",
				collapsed: true,
			},
		],
		summary: (orders) => money(orders.reduce((sum, o) => sum + o.totalAmount, 0)),
	},
	defaultSortField: "createdAt",
	defaultSortDir: "desc",
	searchPlaceholder: t("admin.equipment.config.searchPlaceholder"),
	useSeasons: true,
	filters: [
		{
			key: "status",
			label: t("admin.equipment.ordersFilters.status"),
			placeholder: t("admin.equipment.ordersFilters.statusAll"),
			options: [
				{ value: "PENDING", label: statusLabel("equipmentOrder", "PENDING") },
				{ value: "AWAITING", label: statusLabel("equipmentOrder", "AWAITING") },
				{
					value: "PARTIALLY_DELIVERED",
					label: statusLabel("equipmentOrder", "PARTIALLY_DELIVERED"),
				},
				{ value: "COMPLETED", label: statusLabel("equipmentOrder", "COMPLETED") },
				{ value: "CANCELLED", label: statusLabel("equipmentOrder", "CANCELLED") },
			],
		},
		{
			key: "paymentStatus",
			label: t("admin.equipment.ordersFilters.payment"),
			placeholder: t("admin.equipment.ordersFilters.paymentAll"),
			options: [
				{ value: "NOT_INVOICED", label: statusLabel("equipmentPayment", "NOT_INVOICED") },
				{ value: "INVOICED", label: statusLabel("equipmentPayment", "INVOICED") },
				{ value: "PAID", label: statusLabel("equipmentPayment", "PAID") },
			],
		},
	],
	matchesSearch: (order, q) => matchesWords(q, getRecipientName(order), order.parentName),
	matchesFilter: (order, key, value) => {
		switch (key) {
			case "status":
				return order.status === value;
			case "paymentStatus":
				return (order.paymentStatus ?? "NOT_INVOICED") === value;
			default:
				return true;
		}
	},
	getSortValue: (order, field) => {
		switch (field) {
			case "athleteName":
				return getRecipientName(order);
			case "parentName":
				return order.parentName ?? "";
			case "totalAmount":
				return String(order.totalAmount).padStart(10, "0");
			case "status":
				return order.status;
			case "paymentStatus":
				return order.paymentStatus ?? "";
			case "createdAt":
				return order.createdAt ?? "";
		}
	},
	exportMapper: (order) => ({
		athleteName: getRecipientName(order),
		parentName: order.parentName ?? "—",
		items: order.items
			.map((i) => {
				const size = i.size ? ` (${i.size})` : "";
				return `${i.name}${size} x${i.quantity}`;
			})
			.join(", "),
		totalAmount: money(order.totalAmount),
		status: statusLabel("equipmentOrder", order.status),
		paymentStatus: statusLabel("equipmentPayment", order.paymentStatus ?? "NOT_INVOICED"),
		createdAt: formatDate(order.createdAt, "—"),
	}),
};

export function renderEquipmentOrderCell(
	order: EquipmentOrderResponse,
	field: EquipmentOrderSortField,
) {
	switch (field) {
		case "athleteName":
			return (
				<span className="font-medium text-on-surface">{shortName(getRecipientName(order))}</span>
			);
		case "parentName":
			return order.parentName ? shortName(order.parentName) : "—";
		case "totalAmount":
			return <span className="font-medium">{money(order.totalAmount)}</span>;
		case "status":
			return <StatusBadge kind="equipmentOrder" status={order.status} />;
		case "paymentStatus":
			return <StatusBadge kind="equipmentPayment" status={order.paymentStatus ?? "NOT_INVOICED"} />;
		case "createdAt":
			return <span className="text-text-light">{formatDate(order.createdAt, "—")}</span>;
	}
}
