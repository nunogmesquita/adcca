import { useEffect, useState } from "react";
import { Link } from "react-router";
import { type EquipmentOrderResponse, fetchAllEquipmentOrders } from "@/api/equipment";
import { Badge, EmptyState } from "@/components/ui";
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
		return <p className="text-sm text-primary">{error}</p>;
	}

	if (orders.length === 0) {
		return <EmptyState message={t("admin.equipment.noOrders")} />;
	}

	return (
		<div className="space-y-3">
			{orders.map((order) => (
				<Link
					key={order.id}
					to={`/admin/equipamentos/${order.id}`}
					className="block rounded-lg border border-border p-4 hover:bg-bg-light transition"
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="space-y-1">
							<div className="flex items-center gap-2">
								<span className="text-sm font-medium text-on-surface">
									{order.athleteName ?? order.coachName ?? order.recipientName ?? "—"}
								</span>
								<span className="text-xs text-text-light">{formatDate(order.createdAt)}</span>
							</div>
							<ul className="text-xs text-text-light list-none m-0 p-0">
								{order.items.map((i) => {
									const size = i.size ? ` — ${t("admin.equipment.sizeLabel")}: ${i.size}` : "";
									return (
										<li key={i.itemId ?? i.name} className="flex items-center gap-1">
											{i.kitGroup && (
												<span className="inline-block rounded bg-primary/10 px-1 py-0.5 text-[10px] font-semibold text-primary leading-none">
													{t("admin.equipment.kitPrefix", { name: i.kitGroup })}
												</span>
											)}
											<span>
												{i.name}
												{size} ×{i.quantity}
											</span>
										</li>
									);
								})}
							</ul>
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
							<span className="text-sm font-semibold text-on-surface">
								{t("common.currency.eur", { amount: order.totalAmount.toFixed(2) })}
							</span>
						</div>
					</div>
				</Link>
			))}
		</div>
	);
}
