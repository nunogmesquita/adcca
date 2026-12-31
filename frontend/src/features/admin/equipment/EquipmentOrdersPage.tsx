import { useMemo } from "react";
import {
	bulkDeleteEquipmentOrders,
	bulkUpdateEquipmentOrders,
	type EquipmentOrderResponse,
	sendEquipmentPickupEmailsBulk,
} from "@/api/equipment";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { statusLabel } from "@/components/ui/status";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonalAdminList } from "@/features/admin/shared/useSeasonalAdminList";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { EquipmentListPage } from "./EquipmentListPage";
import {
	type EquipmentOrderSortField,
	equipmentOrdersConfig,
	renderEquipmentOrderCell,
} from "./equipmentOrders.config";
import { clubOrderExport } from "./orderExport";
import { recipientOf } from "./orderLists";
import { useOrderBulkActions } from "./useOrderBulkActions";

/** The orders of athletes and coaches, billed with the month. */
export function EquipmentOrdersPage() {
	const list = useSeasonalAdminList<EquipmentOrderResponse, EquipmentOrderSortField>(
		equipmentOrdersConfig,
		"equipamentos",
	);
	const bulk = useBulkDelete({
		removeMany: bulkDeleteEquipmentOrders,
		labelOf: (id) => {
			const order = list.items.find((o) => o.id === id);
			return order ? recipientOf(order) : id;
		},
		refresh: list.refresh,
	});

	// Detailed export: one row per order with expanded item detail columns
	const detailedExportColumns: ExportColumn[] = useMemo(
		() => [
			{ key: "recipient", label: t("admin.equipment.exportColumns.recipient") },
			{ key: "parentName", label: t("admin.equipment.exportColumns.parentName") },
			{ key: "items", label: t("admin.equipment.exportColumns.itemsDetail") },
			{ key: "orderTotal", label: t("admin.equipment.exportColumns.total") },
			{ key: "status", label: t("admin.equipment.exportColumns.status") },
			{ key: "paymentStatus", label: t("admin.equipment.exportColumns.payment") },
			{ key: "createdAt", label: t("admin.equipment.exportColumns.date") },
		],
		[],
	);

	const detailedExportData: Record<string, string>[] = useMemo(() => {
		return list.sorted.map((order) => {
			const recipient = recipientOf(order);
			const itemsDetail = order.items
				.map((item) => {
					const size = item.size ?? "—";
					const subtotal = money(item.price * item.quantity);
					return `${item.name} | ${size} | x${item.quantity} | ${subtotal}`;
				})
				.join("\n");
			return {
				recipient,
				parentName: order.parentName ?? "—",
				items: itemsDetail,
				orderTotal: money(order.totalAmount),
				status: statusLabel("equipmentOrder", order.status),
				paymentStatus: statusLabel("equipmentPayment", order.paymentStatus ?? "NOT_INVOICED"),
				createdAt: formatDate(order.createdAt, "—"),
			};
		});
	}, [list.sorted]);

	const orderExport = useMemo(() => clubOrderExport(list.filtered), [list.filtered]);
	const orderActions = useOrderBulkActions({
		updateStatus: (ids, status) => bulkUpdateEquipmentOrders({ ids, status }),
		sendPickupEmails: sendEquipmentPickupEmailsBulk,
		refresh: list.refresh,
	});

	return (
		<EquipmentListPage
			subtitle={t("admin.equipment.subtitle")}
			seasonSelector={<SeasonSelector season={list.season} />}
			orderExport={orderExport}
		>
			<AdminListState list={list} emptyMessage={t("admin.equipment.emptyState")} className="mt-6">
				<AdminFilterBar list={list} />

				{orderActions.feedback}

				<AdminListTable
					list={list}
					renderCell={renderEquipmentOrderCell}
					rowHref={(order) => `/admin/equipamentos/${order.id}`}
					exportTitle={t("admin.equipment.ordersExportTitle")}
					exportColumns={detailedExportColumns}
					exportData={detailedExportData}
					entityLabel={t("admin.equipment.entityLabel")}
					bulkActions={orderActions.bulkActions}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
				{orderActions.dialog}
			</AdminListState>
		</EquipmentListPage>
	);
}
