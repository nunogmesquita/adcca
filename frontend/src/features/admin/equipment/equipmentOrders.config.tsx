import type { EquipmentOrderResponse } from "@/api/equipment";
import { fetchAllEquipmentOrders } from "@/api/equipment";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import type { AdminListConfig } from "../shared/useAdminList";
import {
	formatDate,
	PAYMENT_STATUS_LABELS,
	paymentVariant,
	STATUS_LABELS,
	statusVariant,
} from "./equipmentOrders.utils";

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
			{ key: "PENDING", label: t("admin.equipment.status.PENDING"), tone: "warning" },
			{ key: "AWAITING", label: t("admin.equipment.status.AWAITING"), tone: "danger" },
			{
				key: "COMPLETED",
				label: t("admin.equipment.status.COMPLETED"),
				tone: "success",
				collapsed: true,
			},
			{
				key: "CANCELLED",
				label: t("admin.equipment.status.CANCELLED"),
				tone: "neutral",
				collapsed: true,
			},
		],
		summary: (orders) =>
			t("common.currency.eur", {
				amount: orders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2),
			}),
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
				{ value: "PENDING", label: t("admin.equipment.status.PENDING") },
				{ value: "AWAITING", label: t("admin.equipment.status.AWAITING") },
				{ value: "COMPLETED", label: t("admin.equipment.status.COMPLETED") },
				{ value: "CANCELLED", label: t("admin.equipment.status.CANCELLED") },
			],
		},
		{
			key: "paymentStatus",
			label: t("admin.equipment.ordersFilters.payment"),
			placeholder: t("admin.equipment.ordersFilters.paymentAll"),
			options: [
				{ value: "NOT_INVOICED", label: t("admin.equipment.paymentStatus.NOT_INVOICED") },
				{ value: "INVOICED", label: t("admin.equipment.paymentStatus.INVOICED") },
				{ value: "PAID", label: t("admin.equipment.paymentStatus.PAID") },
			],
		},
	],
	matchesSearch: (order, q) =>
		getRecipientName(order).toLowerCase().includes(q) ||
		(order.parentName ?? "").toLowerCase().includes(q),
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
		totalAmount: t("common.currency.eur", { amount: order.totalAmount.toFixed(2) }),
		status: STATUS_LABELS[order.status] ?? order.status,
		paymentStatus: PAYMENT_STATUS_LABELS[order.paymentStatus ?? "NOT_INVOICED"] ?? "",
		createdAt: formatDate(order.createdAt),
	}),
};

export function renderEquipmentOrderCell(
	order: EquipmentOrderResponse,
	field: EquipmentOrderSortField,
) {
	switch (field) {
		case "athleteName":
			return <span className="font-medium text-on-surface">{getRecipientName(order)}</span>;
		case "parentName":
			return order.parentName ?? "—";
		case "totalAmount":
			return (
				<span className="font-medium">
					{t("common.currency.eur", { amount: order.totalAmount.toFixed(2) })}
				</span>
			);
		case "status":
			return (
				<Badge
					variant={statusVariant(order.status) as "primary" | "amber" | "green" | "red" | "gray"}
				>
					{STATUS_LABELS[order.status] ?? order.status}
				</Badge>
			);
		case "paymentStatus":
			return (
				<Badge
					variant={
						paymentVariant(order.paymentStatus) as "primary" | "amber" | "green" | "red" | "gray"
					}
				>
					{PAYMENT_STATUS_LABELS[order.paymentStatus ?? "NOT_INVOICED"] ?? "—"}
				</Badge>
			);
		case "createdAt":
			return <span className="text-text-light">{formatDate(order.createdAt)}</span>;
	}
}
