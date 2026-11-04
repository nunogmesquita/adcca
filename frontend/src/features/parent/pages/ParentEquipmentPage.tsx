import { Link } from "react-router";
import { fetchPortalEquipmentOrders } from "@/api/parentPortal";
import { eurosWithCents } from "@/components/charts/chartTooltip";
import { Badge, buttonClasses, EmptyState, PageHeader, Panel } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { usePortalData } from "../hooks/usePortalData";
import { equipmentOrderPath } from "../portalLinks";

/** Equipamentos: the family's orders and their state, and the way to order more. */
export function ParentEquipmentPage() {
	const orders = usePortalData(fetchPortalEquipmentOrders, []);
	return (
		<div className="max-w-2xl space-y-4">
			<PageHeader
				title={t("parent.equipment.title")}
				actions={
					<Link to={equipmentOrderPath()} className={buttonClasses("primary", "md")}>
						{t("parent.equipment.order")}
					</Link>
				}
			/>
			{orders.status !== "ready" ? (
				<Panel title={t("parent.equipment.title")} status={orders.status} onRetry={orders.reload} />
			) : orders.data.length === 0 ? (
				<EmptyState message={t("parent.equipment.empty")} variant="card" />
			) : (
				<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
					{orders.data.map((order) => (
						<li key={order.id} className="flex items-start gap-3 px-4 py-3">
							<span className="min-w-0 flex-1">
								<span className="block text-sm font-medium text-on-surface">
									{order.lines
										.map(
											(l) =>
												`${l.quantity > 1 ? `${l.quantity}× ` : ""}${l.name}${l.size ? `, ${l.size}` : ""}`,
										)
										.join("; ")}
								</span>
								<span className="block text-xs text-text-light">
									{order.athleteName
										? `${t("parent.equipment.for", { name: order.athleteName })}. `
										: ""}
									{t("parent.equipment.orderedOn", { date: formatDate(order.createdAt) })}
								</span>
							</span>
							<span className="flex flex-col items-end gap-1">
								<Badge
									variant={
										order.status === "COMPLETED"
											? "green"
											: order.status === "CANCELLED"
												? "gray"
												: "amber"
									}
								>
									{t(`parent.equipment.status.${order.status as "PENDING"}`)}
								</Badge>
								<span className="text-sm font-semibold tabular-nums">
									{eurosWithCents(order.total)}
								</span>
							</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
