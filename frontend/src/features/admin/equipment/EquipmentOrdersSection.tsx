import { useEffect, useState } from "react";
import { Link } from "react-router";
import { type EquipmentOrderResponse, fetchAllEquipmentOrders } from "@/api/equipment";
import { EmptyState, LoadError, LoadingState } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { kitLabel } from "@/utils/kitLabel";
import { money } from "@/utils/money";
import { shortName } from "@/utils/shortName";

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
		return <LoadingState />;
	}

	if (error) {
		return <LoadError message={error} />;
	}

	if (orders.length === 0) {
		return <EmptyState variant="section" message={t("admin.equipment.noOrders")} />;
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
									{shortName(order.athleteName ?? order.coachName ?? order.recipientName ?? "—")}
								</span>
								<span className="text-xs text-text-light">{formatDate(order.createdAt, "—")}</span>
							</div>
							<ul className="text-xs text-text-light list-none m-0 p-0">
								{order.items.map((i) => {
									const size = i.size ? ` — ${t("admin.equipment.sizeLabel")}: ${i.size}` : "";
									return (
										<li key={i.itemId ?? i.name} className="flex items-center gap-1">
											{i.kitGroup && (
												<span className="inline-block rounded bg-primary/10 px-1 py-0.5 text-[10px] font-semibold text-primary leading-none">
													{kitLabel(i.kitGroup)}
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
							<StatusBadge kind="equipmentOrder" status={order.status} />
							<StatusBadge kind="equipmentPayment" status={order.paymentStatus ?? "NOT_INVOICED"} />
							<span className="text-sm font-semibold text-on-surface">
								{money(order.totalAmount)}
							</span>
						</div>
					</div>
				</Link>
			))}
		</div>
	);
}
