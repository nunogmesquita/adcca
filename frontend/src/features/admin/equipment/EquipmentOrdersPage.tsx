import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
	bulkDeleteEquipmentOrders,
	bulkUpdateEquipmentOrders,
	type EquipmentOrderResponse,
	type PickupEmailResult,
	sendEquipmentPickupEmailsBulk,
} from "@/api/equipment";
import { DataTable } from "@/components/table/DataTable";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { Button, EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonSelection } from "@/features/admin/shared/useSeasonSelection";
import { t } from "@/i18n";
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

	function renderBulkActions(selectedIds: Set<string>, clearSelection: () => void) {
		return (
			<BulkStatusToolbar
				selectedIds={selectedIds}
				onApplied={() => {
					clearSelection();
					list.refresh();
				}}
			/>
		);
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

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{t("admin.equipment.countFiltered", {
							filtered: String(list.filtered.length),
							total: String(list.items.length),
						})}
					</p>
				)}

				<DataTable
					columns={equipmentOrdersConfig.columns}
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
					renderBulkActions={renderBulkActions}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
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

function BulkStatusToolbar({
	selectedIds,
	onApplied,
}: Readonly<{
	selectedIds: Set<string>;
	onApplied: () => void;
}>) {
	const [bulkStatus, setBulkStatus] = useState("");
	const [applying, setApplying] = useState(false);
	const [sendingPickup, setSendingPickup] = useState(false);
	const [pickupResult, setPickupResult] = useState<PickupEmailResult | null>(null);

	const canApply = bulkStatus;

	async function handleApply() {
		if (!canApply) return;
		setApplying(true);
		try {
			await bulkUpdateEquipmentOrders({
				ids: [...selectedIds],
				status: bulkStatus,
			});
			setBulkStatus("");
			onApplied();
		} catch {
			// silently fail — could add toast
		} finally {
			setApplying(false);
		}
	}

	async function handleSendPickup() {
		setSendingPickup(true);
		setPickupResult(null);
		try {
			const result = await sendEquipmentPickupEmailsBulk([...selectedIds]);
			setPickupResult(result);
			onApplied();
		} catch {
			// silently fail — could add toast
		} finally {
			setSendingPickup(false);
		}
	}

	return (
		<>
			<select
				value={bulkStatus}
				onChange={(e) => setBulkStatus(e.target.value)}
				className="rounded border border-border bg-surface px-2 py-1 text-xs"
				aria-label={t("admin.equipment.bulkStatusLabel")}
			>
				<option value="">{t("admin.equipment.bulkStatusPlaceholder")}</option>
				<option value="PENDING">{t("admin.equipment.status.PENDING")}</option>
				<option value="AWAITING">{t("admin.equipment.status.AWAITING")}</option>
				<option value="COMPLETED">{t("admin.equipment.status.COMPLETED")}</option>
				<option value="CANCELLED">{t("admin.equipment.status.CANCELLED")}</option>
			</select>
			<Button size="sm" onClick={handleApply} disabled={!canApply || applying}>
				{applying ? t("common.processing") : t("admin.equipment.bulkApply")}
			</Button>
			<Button
				size="sm"
				variant="outline"
				onClick={handleSendPickup}
				disabled={sendingPickup || selectedIds.size === 0}
			>
				{sendingPickup ? t("common.processing") : t("admin.equipment.pickup.bulkSend")}
			</Button>
			{pickupResult && (
				<span className="text-xs text-text-light">
					{t("admin.equipment.pickup.summary", {
						sent: String(pickupResult.sent),
						skipped: String(pickupResult.skipped),
						failed: String(pickupResult.failed),
					})}
				</span>
			)}
		</>
	);
}
