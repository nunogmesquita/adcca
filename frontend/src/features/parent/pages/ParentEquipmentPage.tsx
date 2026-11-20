import { fetchPortalEquipmentOrders } from "@/api/parentPortal";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ListRow, RowList } from "@/components/ui/ListRow";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { buysForFamily } from "../guardianRole";
import { usePortalData } from "../hooks/usePortalData";
import { useParentPortal } from "../layout/ParentPortalContext";
import { equipmentOrderPath } from "../portalLinks";

/** Equipamentos: the family's orders and their state, and the way to order more. */
export function ParentEquipmentPage() {
	const orders = usePortalData(fetchPortalEquipmentOrders, []);
	const { me } = useParentPortal();
	return (
		<div className="max-w-2xl space-y-4">
			<PageHeader
				title={t("parent.equipment.title")}
				actions={
					buysForFamily(me) ? (
						<ButtonLink to={equipmentOrderPath()} variant="primary">
							{t("parent.equipment.order")}
						</ButtonLink>
					) : undefined
				}
			/>
			{orders.status !== "ready" ? (
				<Panel title={t("parent.equipment.title")} status={orders.status} onRetry={orders.reload} />
			) : orders.data.length === 0 ? (
				<EmptyState message={t("parent.equipment.empty")} variant="card" />
			) : (
				<RowList>
					{orders.data.map((order) => (
						<ListRow
							key={order.id}
							title={
								<>
									{order.lines.map((l, i) => (
										<span key={`${l.name}-${l.size}`}>
											{i > 0 && "; "}
											{`${l.quantity > 1 ? `${l.quantity}× ` : ""}${l.name}${l.size ? `, ${l.size}` : ""}`}
											{partly(order.status) && l.delivered && (
												<span className="font-normal text-status-success-text">
													{` (${
														l.deliveredOn
															? t("parent.equipment.deliveredOn", {
																	date: formatDate(l.deliveredOn),
																})
															: t("parent.equipment.delivered")
													})`}
												</span>
											)}
										</span>
									))}
								</>
							}
							subtitle={
								<>
									{order.athleteName
										? `${t("parent.equipment.for", { name: order.athleteName })}. `
										: ""}
									{t("parent.equipment.orderedOn", { date: formatDate(order.createdAt) })}
								</>
							}
							end={
								<>
									<StatusBadge kind="equipmentOrder" status={order.status} />
									<span className="text-sm font-semibold tabular-nums">{money(order.total)}</span>
								</>
							}
						/>
					))}
				</RowList>
			)}
		</div>
	);
}

/** Per-line delivery only tells something while the order is part-way through. */
function partly(status: string): boolean {
	return status === "PARTIALLY_DELIVERED";
}
