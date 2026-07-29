import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type EquipmentOrderResponse, fetchAllEquipmentOrders } from "@/api/equipment";
import { Badge } from "@/components/ui";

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

interface EquipmentOrdersSectionProps {
	athleteId?: string;
	parentId?: string;
}

export function EquipmentOrdersSection({
	athleteId,
	parentId,
}: Readonly<EquipmentOrdersSectionProps>) {
	const [orders, setOrders] = useState<EquipmentOrderResponse[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setLoading(true);
		fetchAllEquipmentOrders({ athleteId, parentId })
			.then(setOrders)
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [athleteId, parentId]);

	if (loading) {
		return <p className="text-sm text-text-light">A carregar encomendas...</p>;
	}

	if (error) {
		return <p className="text-sm text-red-600">{error}</p>;
	}

	if (orders.length === 0) {
		return <p className="text-sm text-text-light">Nenhuma encomenda de equipamento.</p>;
	}

	return (
		<div className="space-y-3">
			{orders.map((order) => (
				<Link
					key={order.id}
					to={`/admin/equipamentos/${order.id}`}
					className="block rounded-lg border border-border p-4 hover:bg-bg-light transition"
				>
					<div className="flex items-center justify-between">
						<div className="space-y-1">
							<div className="flex items-center gap-2">
								<span className="text-sm font-medium text-gray-800">{order.athleteName}</span>
								<span className="text-xs text-text-light">{formatDate(order.createdAt)}</span>
							</div>
							<div className="text-xs text-text-light">
								{order.items
									.map((i) => `${i.name}${i.size ? ` (${i.size})` : ""} ×${i.quantity}`)
									.join(", ")}
							</div>
						</div>
						<div className="flex items-center gap-2">
							<Badge
								variant={
									statusVariant(order.status) as "primary" | "amber" | "green" | "red" | "gray"
								}
							>
								{STATUS_LABELS[order.status] ?? order.status}
							</Badge>
							<Badge
								variant={
									paymentVariant(order.paymentStatus) as
										| "primary"
										| "amber"
										| "green"
										| "red"
										| "gray"
								}
							>
								{PAYMENT_STATUS_LABELS[order.paymentStatus ?? "NOT_INVOICED"] ?? "—"}
							</Badge>
							<span className="text-sm font-semibold text-gray-800">
								{order.totalAmount.toFixed(2)} EUR
							</span>
						</div>
					</div>
				</Link>
			))}
		</div>
	);
}
