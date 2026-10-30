import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
	bulkDeleteEquipmentOrders,
	bulkUpdateEquipmentOrders,
	type EquipmentOrderResponse,
	type PickupEmailResult,
	sendEquipmentPickupEmailsBulk,
} from "@/api/equipment";
import { apiErrorMessage } from "@/api/http";
import { DataTable } from "@/components/table/DataTable";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { Alert, Button, EmptyState, type MenuAction } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonSelection } from "@/features/admin/shared/useSeasonSelection";
import { t } from "@/i18n";
import { BulkStatusDialog } from "./BulkStatusDialog";
import { CreateEquipmentOrderForm } from "./CreateEquipmentOrderForm";
import { EquipmentConfigDialog } from "./EquipmentConfigDialog";
import { EquipmentExportDialog } from "./EquipmentExportDialog";
import {
	type EquipmentOrderSortField,
	equipmentOrdersConfig,
	renderEquipmentOrderCell,
} from "./equipmentOrders.config";
import { formatDate, PAYMENT_STATUS_LABELS, STATUS_LABELS } from "./equipmentOrders.utils";

export function EquipmentOrdersPage() {
	const navigate = useNavigate();
	const list = useAdminList<EquipmentOrderResponse, EquipmentOrderSortField>(equipmentOrdersConfig);
	const { seasons, selectedSeason, setSelectedSeason } = useSeasonSelection();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const bulk = useBulkDelete({
		removeMany: bulkDeleteEquipmentOrders,
		labelOf: (id) => {
			const order = list.items.find((o) => o.id === id);
			return order?.athleteName ?? order?.coachName ?? order?.recipientName ?? id;
		},
		refresh: list.refresh,
	});

	// Drive the list's season (and its re-fetch) from the shared selector.
	useEffect(() => {
		if (selectedSeason) list.setSelectedSeason(selectedSeason);
	}, [selectedSeason, list.setSelectedSeason]);
	const [showExportDialog, setShowExportDialog] = useState(false);
	// The notification bell links here to put a kit right.
	const [searchParams, setSearchParams] = useSearchParams();
	const configTab = searchParams.get("config") === "kits" ? "kits" : null;
	const [showConfigDialog, setShowConfigDialog] = useState(configTab !== null);

	const filters = equipmentOrdersConfig.filters ?? [];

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
					const subtotal = (item.price * item.quantity).toFixed(2);
					return `${item.name} | ${size} | x${item.quantity} | ${t("common.currency.eur", { amount: subtotal })}`;
				})
				.join("\n");
			return {
				recipient,
				parentName: order.parentName ?? "—",
				items: itemsDetail,
				orderTotal: t("common.currency.eur", { amount: order.totalAmount.toFixed(2) }),
				status: STATUS_LABELS[order.status] ?? order.status,
				paymentStatus: PAYMENT_STATUS_LABELS[order.paymentStatus ?? "NOT_INVOICED"] ?? "",
				createdAt: formatDate(order.createdAt),
			};
		});
	}, [list.sorted]);

	// The bulk status sheet acts on the selection it was opened with.
	const [statusTarget, setStatusTarget] = useState<{
		ids: Set<string>;
		clear: () => void;
	} | null>(null);
	const [bulkFeedback, setBulkFeedback] = useState<{
		tone: "success" | "danger";
		message: string;
	} | null>(null);

	async function applyBulkStatus(status: string) {
		if (!statusTarget) return;
		try {
			await bulkUpdateEquipmentOrders({ ids: [...statusTarget.ids], status });
			setBulkFeedback({
				tone: "success",
				message: t("admin.equipment.bulkStatusDone", { count: String(statusTarget.ids.size) }),
			});
			statusTarget.clear();
			setStatusTarget(null);
			list.refresh();
		} catch (err) {
			setBulkFeedback({
				tone: "danger",
				message: apiErrorMessage(err, t("admin.equipment.bulkStatusFailed")),
			});
			setStatusTarget(null);
		}
	}

	async function sendPickupEmails(ids: Set<string>, clearSelection: () => void) {
		setBulkFeedback(null);
		try {
			const result: PickupEmailResult = await sendEquipmentPickupEmailsBulk([...ids]);
			setBulkFeedback({
				tone: result.failed > 0 ? "danger" : "success",
				message: t("admin.equipment.pickup.summary", {
					sent: String(result.sent),
					skipped: String(result.skipped),
					failed: String(result.failed),
				}),
			});
			clearSelection();
			list.refresh();
		} catch (err) {
			setBulkFeedback({
				tone: "danger",
				message: apiErrorMessage(err, t("admin.equipment.pickup.bulkFailed")),
			});
		}
	}

	function bulkActions(selectedIds: Set<string>, clearSelection: () => void): MenuAction[] {
		return [
			{
				key: "status",
				label: t("admin.equipment.bulkStatusLabel"),
				icon: "sync_alt",
				onSelect: () => setStatusTarget({ ids: new Set(selectedIds), clear: clearSelection }),
			},
			{
				key: "pickup",
				label: t("admin.equipment.pickup.bulkSend"),
				icon: "mail",
				onSelect: () => sendPickupEmails(new Set(selectedIds), clearSelection),
			},
		];
	}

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

	let content: ReactNode;
	if (list.noActiveSeason) {
		content = <NoActiveSeasonState className="mt-6" />;
	} else if (list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.equipment.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={equipmentOrdersConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={filters}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>

				{bulkFeedback && (
					<Alert
						tone={bulkFeedback.tone}
						className="mb-3"
						action={
							<button
								type="button"
								onClick={() => setBulkFeedback(null)}
								aria-label={t("common.close")}
								className="-m-2 flex h-11 w-11 cursor-pointer items-center justify-center"
							>
								<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
									close
								</span>
							</button>
						}
					>
						{bulkFeedback.message}
					</Alert>
				)}

				<DataTable
					columns={equipmentOrdersConfig.columns}
					grouping={equipmentOrdersConfig.grouping}
					rows={list.sorted}
					renderCell={renderEquipmentOrderCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(order) => navigate(`/admin/equipamentos/${order.id}`)}
					exportTitle={t("admin.equipment.ordersExportTitle")}
					exportColumns={detailedExportColumns}
					exportData={detailedExportData}
					entityLabel={t("admin.equipment.entityLabel")}
					totalCount={list.items.length}
					bulkActions={bulkActions}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
				<BulkStatusDialog
					open={statusTarget !== null}
					count={statusTarget?.ids.size ?? 0}
					onClose={() => setStatusTarget(null)}
					onApply={applyBulkStatus}
				/>
			</div>
		);
	}

	return (
		<AdminListPage
			title={t("admin.equipment.title")}
			subtitle={t("admin.equipment.subtitle")}
			createLabel={t("admin.equipment.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			seasonSelector={
				<SeasonSelector seasons={seasons} selected={selectedSeason} onSelect={setSelectedSeason} />
			}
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
			{content}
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
