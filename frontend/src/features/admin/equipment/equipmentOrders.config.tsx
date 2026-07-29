import type { EquipmentOrderResponse } from "@/api/equipment";
import { fetchAllEquipmentOrders } from "@/api/equipment";
import { Badge } from "@/components/ui";
import type { AdminListConfig } from "../shared/useAdminList";

export type EquipmentOrderSortField =
	| "athleteName"
	| "parentName"
	| "totalAmount"
	| "status"
	| "paymentStatus"
	| "createdAt";

const STATUS_LABELS: Record<string, string> = {
	PENDING: "Pendente",
	AWAITING: "A Aguardar",
	COMPLETED: "Concluído",
	CANCELLED: "Cancelado",
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
	NOT_INVOICED: "Não faturado",
	INVOICED: "Faturado",
	PAID: "Pago",
};

function statusVariant(status: string) {
	switch (status) {
		case "PENDING":
			return "amber";
		case "AWAITING":
			return "primary";
		case "COMPLETED":
			return "green";
		case "CANCELLED":
			return "red";
		default:
			return "gray";
	}
}

function paymentVariant(status: string | null) {
	switch (status) {
		case "PAID":
			return "green";
		case "INVOICED":
			return "primary";
		default:
			return "gray";
	}
}

function formatDate(isoString: string | null): string {
	if (!isoString) return "—";
	const date = new Date(isoString);
	return date.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export const equipmentOrdersConfig: AdminListConfig<
	EquipmentOrderResponse,
	EquipmentOrderSortField
> = {
	fetchFn: () => fetchAllEquipmentOrders(),
	columns: [
		{ key: "athleteName", label: "Atleta", toggleable: false },
		{ key: "parentName", label: "EE" },
		{ key: "totalAmount", label: "Total" },
		{ key: "status", label: "Estado" },
		{ key: "paymentStatus", label: "Pagamento" },
		{ key: "createdAt", label: "Data" },
	],
	defaultSortField: "createdAt",
	defaultSortDir: "desc",
	searchPlaceholder: "Nome do atleta ou EE...",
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
		order.athleteName.toLowerCase().includes(q) || order.parentName.toLowerCase().includes(q),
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
				return order.athleteName;
			case "parentName":
				return order.parentName;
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
		athleteName: order.athleteName,
		parentName: order.parentName,
		items: order.items
			.map((i) => `${i.name}${i.size ? ` (${i.size})` : ""} x${i.quantity}`)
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
			return <span className="font-medium text-gray-800">{order.athleteName}</span>;
		case "parentName":
			return order.parentName;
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
