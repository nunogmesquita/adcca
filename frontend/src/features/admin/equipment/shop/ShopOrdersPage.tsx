import { useMemo } from "react";
import { bulkUpdateShopOrders, type ShopOrder, sendShopPickupEmails } from "@/api/shopOrders";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import type { BulkStatus } from "../BulkStatusDialog";
import { EquipmentListPage } from "../EquipmentListPage";
import { useOrderBulkActions } from "../useOrderBulkActions";
import {
	renderShopOrderCell,
	type ShopOrderSortField,
	shopOrderExport,
	shopOrdersConfig,
} from "./shopOrders.config";

/** Cancelling owes money and can't be undone, so it is done one order at a time, on its page. */
const BULK_STATUSES: readonly BulkStatus[] = ["PENDING", "AWAITING", "COMPLETED"];

/** The Loja's orders: placed and paid by the public, prepared and handed over by the club. */
export function ShopOrdersPage() {
	const list = useAdminList<ShopOrder, ShopOrderSortField>(shopOrdersConfig);
	const orderExport = useMemo(() => shopOrderExport(list.filtered), [list.filtered]);
	const orderActions = useOrderBulkActions({
		updateStatus: bulkUpdateShopOrders,
		sendPickupEmails: sendShopPickupEmails,
		statuses: BULK_STATUSES,
		refresh: list.refresh,
	});

	return (
		<EquipmentListPage
			subtitle={t("admin.equipment.shopOrders.subtitle")}
			orderExport={orderExport}
		>
			<AdminListState
				list={list}
				emptyMessage={t("admin.equipment.shopOrders.empty")}
				className="mt-6"
			>
				<AdminFilterBar list={list} />
				{orderActions.feedback}
				<AdminListTable
					list={list}
					renderCell={renderShopOrderCell}
					rowHref={(order) => `/admin/equipamentos/loja/${order.id}`}
					exportTitle={t("admin.equipment.shopOrders.exportTitle")}
					entityLabel={t("admin.equipment.entityLabel")}
					bulkActions={orderActions.bulkActions}
				/>
				{orderActions.dialog}
			</AdminListState>
		</EquipmentListPage>
	);
}
