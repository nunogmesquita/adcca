import type { EquipmentOrderResponse } from "@/api/equipment";
import { fetchAllEquipmentOrders } from "@/api/equipment";
import { Badge } from "@/components/ui";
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
	fetchFn: () => fetchAllEquipmentOrders(),
	columns: [
		{ key: "athleteName", label: "Destinatário", toggleable: false },
		{ key: "parentName", label: "EE" },
		{ key: "totalAmount", label: "Total" },
		{ key: "status", label: "Estado" },
		{ key: "paymentStatus", label: "Pagamento" },
		{ key: "createdAt", label: "Data" },
	],
	defaultSortField: "createdAt",
	defaultSortDir: "desc",
	searchPlaceholder: "Nome do atleta, treinador ou EE...",
	useSeasons: false,
	filters: [
		{
			key: "status",
			label: "Estado",
			placeholder: "Todos",
			options: [
				{ value: "PENDING", label: "Pendente" },
				{ value: "AWAITING", label: "A Aguardar" },
				{ value: "COMPLETED", label: "Concluído" },
				{ value: "CANCELLED", label: "Cancelado" },
			],
		},
		{
			key: "paymentStatus",
			label: "Pagamento",
			placeholder: "Todos",
			options: [
				{ value: "NOT_INVOICED", label: "Não faturado" },
				{ value: "INVOICED", label: "Faturado" },
				{ value: "PAID", label: "Pago" },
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
		totalAmount: `${order.totalAmount.toFixed(2)} EUR`,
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
			return <span className="font-medium text-gray-800">{getRecipientName(order)}</span>;
		case "parentName":
			return order.parentName ?? "—";
		case "totalAmount":
			return <span className="font-medium">{order.totalAmount.toFixed(2)} EUR</span>;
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
