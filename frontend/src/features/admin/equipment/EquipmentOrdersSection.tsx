import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type EquipmentOrderResponse, fetchAllEquipmentOrders } from "@/api/equipment";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import {
	formatDate,
	PAYMENT_STATUS_LABELS,
	paymentVariant,
	STATUS_LABELS,
	statusVariant,
} from "./equipmentOrders.utils";

interface EquipmentOrdersSectionProps {
	athleteId?: string;
	parentId?: string;
	coachId?: string;
}

export function EquipmentOrdersSection({
	athleteId,
	parentId,
	coachId,
}: Readonly<EquipmentOrdersSectionProps>) {
	const [orders, setOrders] = useState<EquipmentOrderResponse[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		// Must have at least one filter — never fetch all orders
		if (!athleteId && !parentId && !coachId) {
			setOrders([]);
			setLoading(false);
			return;
		}
		setLoading(true);
		fetchAllEquipmentOrders({ athleteId, parentId, coachId })
			.then(setOrders)
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [athleteId, parentId, coachId]);

	if (loading) {
		return <p className="text-sm text-text-light">{t("admin.equipment.loadingOrders")}</p>;
	}

	if (error) {
		return <p className="text-sm text-red-600">{error}</p>;
	}

	if (orders.length === 0) {
		return <p className="text-sm text-text-light">{t("admin.equipment.noOrders")}</p>;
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
								<span className="text-sm font-medium text-gray-800">
									{order.athleteName ?? order.coachName ?? order.recipientName ?? "—"}
								</span>
								<span className="text-xs text-text-light">{formatDate(order.createdAt)}</span>
							</div>
							<div className="text-xs text-text-light">
								{order.items
									.map((i) => {
										const size = i.size ? ` (${i.size})` : "";
										return `${i.name}${size} ×${i.quantity}`;
									})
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
