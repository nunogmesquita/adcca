import type { ReactNode } from "react";
import { bulkUpdateShopOrders, type ShopOrder, sendShopPickupEmails } from "@/api/shopOrders";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState, LoadingState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import type { BulkStatus } from "../BulkStatusDialog";
import { EquipmentTabs } from "../EquipmentTabs";
import { useOrderBulkActions } from "../useOrderBulkActions";
import {
	renderShopOrderCell,
	type ShopOrderSortField,
	shopOrdersConfig,
} from "./shopOrders.config";

/** Cancelling owes money and can't be undone, so it is done one order at a time, on its page. */
const BULK_STATUSES: readonly BulkStatus[] = ["PENDING", "AWAITING", "COMPLETED"];

/** The Loja's orders: placed and paid by the public, prepared and handed over by the club. */
export function ShopOrdersPage() {
	const list = useAdminList<ShopOrder, ShopOrderSortField>(shopOrdersConfig);
	const orderActions = useOrderBulkActions({
		updateStatus: bulkUpdateShopOrders,
		sendPickupEmails: sendShopPickupEmails,
		statuses: BULK_STATUSES,
		refresh: list.refresh,
	});

	let content: ReactNode;
	if (list.loading) {
		content = <LoadingState className="mt-6" />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.equipment.shopOrders.empty")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={shopOrdersConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={shopOrdersConfig.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>
				{orderActions.feedback}
				<DataTable
					columns={shopOrdersConfig.columns}
					grouping={shopOrdersConfig.grouping}
					rows={list.sorted}
					renderCell={renderShopOrderCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					rowHref={(order) => `/admin/equipamentos/loja/${order.id}`}
					exportTitle={t("admin.equipment.shopOrders.exportTitle")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.equipment.entityLabel")}
					totalCount={list.items.length}
					bulkActions={orderActions.bulkActions}
				/>
				{orderActions.dialog}
			</div>
		);
	}

	return (
		<AdminListPage
			title={t("admin.equipment.title")}
			subtitle={t("admin.equipment.shopOrders.subtitle")}
		>
			<EquipmentTabs />
			{content}
		</AdminListPage>
	);
}
