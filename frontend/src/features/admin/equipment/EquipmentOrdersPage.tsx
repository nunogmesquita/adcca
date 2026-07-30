import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { EquipmentOrderResponse } from "@/api/equipment";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import {
	type EquipmentOrderSortField,
	equipmentOrdersConfig,
	renderEquipmentOrderCell,
} from "./equipmentOrders.config";

export function EquipmentOrdersPage() {
	const navigate = useNavigate();
	const list = useAdminList<EquipmentOrderResponse, EquipmentOrderSortField>(equipmentOrdersConfig);

	const filters = equipmentOrdersConfig.filters ?? [];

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
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel="encomendas"
					onBulkDelete={list.handleBulkDelete}
				/>
			</div>
		);
	}

	return (
		<AdminListPage title={t("admin.equipment.title")} subtitle={t("admin.equipment.subtitle")}>
			{content}
		</AdminListPage>
	);
}
