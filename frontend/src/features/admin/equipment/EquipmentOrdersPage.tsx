import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
	bulkDeleteEquipmentOrders,
	bulkUpdateEquipmentOrders,
	type EquipmentOrderResponse,
	sendEquipmentPickupEmailsBulk,
} from "@/api/equipment";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { Button } from "@/components/ui";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { statusLabel } from "@/components/ui/status";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonalAdminList } from "@/features/admin/shared/useSeasonalAdminList";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { CreateEquipmentOrderForm } from "./CreateEquipmentOrderForm";
import { EquipmentConfigDialog } from "./EquipmentConfigDialog";
import { EquipmentExportDialog } from "./EquipmentExportDialog";
import { EquipmentTabs } from "./EquipmentTabs";
import {
	type EquipmentOrderSortField,
	equipmentOrdersConfig,
	renderEquipmentOrderCell,
} from "./equipmentOrders.config";
import { useOrderBulkActions } from "./useOrderBulkActions";

export function EquipmentOrdersPage() {
	const navigate = useNavigate();
	const list = useSeasonalAdminList<EquipmentOrderResponse, EquipmentOrderSortField>(
		equipmentOrdersConfig,
		"equipamentos",
	);
	const [showCreateForm, setShowCreateForm] = useState(false);
	const bulk = useBulkDelete({
		removeMany: bulkDeleteEquipmentOrders,
		labelOf: (id) => {
			const order = list.items.find((o) => o.id === id);
			return order?.athleteName ?? order?.coachName ?? order?.recipientName ?? id;
		},
		refresh: list.refresh,
	});

	const [showExportDialog, setShowExportDialog] = useState(false);
	// The notification bell links here to put a kit right.
	const [searchParams, setSearchParams] = useSearchParams();
	const configTab = searchParams.get("config") === "kits" ? "kits" : null;
	const [showConfigDialog, setShowConfigDialog] = useState(configTab !== null);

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
			const recipient = order.athleteName ?? order.coachName ?? order.recipientName ?? "—";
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

	const orderActions = useOrderBulkActions({
		updateStatus: (ids, status) => bulkUpdateEquipmentOrders({ ids, status }),
		sendPickupEmails: sendEquipmentPickupEmailsBulk,
		refresh: list.refresh,
	});

	if (showCreateForm) {
		return (
			<CreateEquipmentOrderForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/equipamentos/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	return (
		<AdminListPage
			title={t("admin.equipment.title")}
			subtitle={t("admin.equipment.subtitle")}
			createLabel={t("admin.equipment.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			seasonSelector={<SeasonSelector season={list.season} />}
			menuActions={[
				{
					key: "config",
					label: t("admin.equipment.configBtn"),
					icon: "settings",
					onSelect: () => setShowConfigDialog(true),
				},
				{
					key: "export",
					label: t("admin.equipment.exportAdvanced"),
					icon: "download",
					onSelect: () => setShowExportDialog(true),
				},
			]}
			actions={
				<>
					<Button variant="outline" onClick={() => setShowConfigDialog(true)}>
						{t("admin.equipment.configBtn")}
					</Button>
					<Button variant="outline" onClick={() => setShowExportDialog(true)}>
						{t("admin.equipment.exportAdvanced")}
					</Button>
				</>
			}
		>
			<EquipmentTabs />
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
			<EquipmentExportDialog
				open={showExportDialog}
				onClose={() => setShowExportDialog(false)}
				orders={list.filtered}
			/>
			<EquipmentConfigDialog
				open={showConfigDialog}
				initialTab={configTab ?? "items"}
				onClose={() => {
					setShowConfigDialog(false);
					if (configTab) setSearchParams({}, { replace: true });
				}}
			/>
		</AdminListPage>
	);
}
