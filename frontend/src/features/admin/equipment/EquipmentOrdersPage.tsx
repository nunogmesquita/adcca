import { type ReactNode, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { bulkUpdateEquipmentOrders, type EquipmentOrderResponse } from "@/api/equipment";
import { DataTable } from "@/components/table/DataTable";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { Button, EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { CreateEquipmentOrderForm } from "./CreateEquipmentOrderForm";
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
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showExportDialog, setShowExportDialog] = useState(false);

	const filters = equipmentOrdersConfig.filters ?? [];

	// Detailed export: one row per order with expanded item detail columns
	const detailedExportColumns: ExportColumn[] = useMemo(
		() => [
			{ key: "recipient", label: "Destinatário" },
			{ key: "parentName", label: "EE" },
			{ key: "items", label: "Artigos (Nome | Tam. | Qtd | Preço)" },
			{ key: "orderTotal", label: "Total" },
			{ key: "status", label: "Estado" },
			{ key: "paymentStatus", label: "Pagamento" },
			{ key: "createdAt", label: "Data" },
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
					return `${item.name} | ${size} | x${item.quantity} | ${subtotal} EUR`;
				})
				.join("\n");
			return {
				recipient,
				parentName: order.parentName ?? "—",
				items: itemsDetail,
				orderTotal: `${order.totalAmount.toFixed(2)} EUR`,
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
			<AdminListPage title={t("admin.equipment.title")} subtitle={t("admin.equipment.subtitle")}>
				<div className="mt-6">
					<CreateEquipmentOrderForm
						onSave={(id) => {
							setShowCreateForm(false);
							navigate(`/admin/equipamentos/${id}`);
						}}
						onCancel={() => setShowCreateForm(false)}
					/>
				</div>
			</AdminListPage>
		);
	}

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.equipment.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={equipmentOrdersConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
				>
					{filters.map((f) => (
						<FilterSelect
							key={f.key}
							label={f.label}
							value={list.filterValues[f.key] ?? ""}
							onChange={(v) => list.setFilterValue(f.key, v)}
							options={list.filterOptions[f.key] ?? f.options ?? []}
							placeholder={f.placeholder}
						/>
					))}
				</FilterBar>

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
					exportTitle="Encomendas de Equipamentos"
					exportColumns={detailedExportColumns}
					exportData={detailedExportData}
					entityLabel="encomendas"
					onBulkDelete={list.handleBulkDelete}
					renderBulkActions={renderBulkActions}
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
			actions={
				<Button variant="outline" onClick={() => setShowExportDialog(true)}>
					{t("admin.equipment.exportAdvanced")}
				</Button>
			}
		>
			{content}
			<EquipmentExportDialog
				open={showExportDialog}
				onClose={() => setShowExportDialog(false)}
				orders={list.filtered}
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
	const [bulkPayment, setBulkPayment] = useState("");
	const [applying, setApplying] = useState(false);

	const canApply = bulkStatus || bulkPayment;

	async function handleApply() {
		if (!canApply) return;
		setApplying(true);
		try {
			await bulkUpdateEquipmentOrders({
				ids: [...selectedIds],
				status: bulkStatus || undefined,
				paymentStatus: bulkPayment || undefined,
			});
			setBulkStatus("");
			setBulkPayment("");
			onApplied();
		} catch {
			// silently fail — could add toast
		} finally {
			setApplying(false);
		}
	}

	return (
		<>
			<select
				value={bulkStatus}
				onChange={(e) => setBulkStatus(e.target.value)}
				className="rounded border border-border bg-white px-2 py-1 text-xs"
				aria-label={t("admin.equipment.bulkStatusLabel")}
			>
				<option value="">{t("admin.equipment.bulkStatusPlaceholder")}</option>
				<option value="PENDING">{t("admin.equipment.status.PENDING")}</option>
				<option value="AWAITING">{t("admin.equipment.status.AWAITING")}</option>
				<option value="COMPLETED">{t("admin.equipment.status.COMPLETED")}</option>
				<option value="CANCELLED">{t("admin.equipment.status.CANCELLED")}</option>
			</select>
			<select
				value={bulkPayment}
				onChange={(e) => setBulkPayment(e.target.value)}
				className="rounded border border-border bg-white px-2 py-1 text-xs"
				aria-label={t("admin.equipment.bulkPaymentLabel")}
			>
				<option value="">{t("admin.equipment.bulkPaymentPlaceholder")}</option>
				<option value="NOT_INVOICED">{t("admin.equipment.paymentStatus.NOT_INVOICED")}</option>
				<option value="INVOICED">{t("admin.equipment.paymentStatus.INVOICED")}</option>
				<option value="PAID">{t("admin.equipment.paymentStatus.PAID")}</option>
			</select>
			<Button size="sm" onClick={handleApply} disabled={!canApply || applying}>
				{applying ? t("common.processing") : t("admin.equipment.bulkApply")}
			</Button>
		</>
	);
}
