import type { EquipmentOrderResponse } from "@/api/equipment";
import type { ExportColumn } from "@/components/table/ExportDialog";
import { statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { orderStatusOptions, recipientOf } from "./orderLists";

/** An article of an order, as "Exportar detalhado" needs it. */
interface ExportOrderItem {
	readonly name: string;
	readonly size: string | null;
	readonly quantity: number;
	readonly imageUrl: string | null;
	readonly delivered: boolean;
	readonly deliveredOn: string | null;
}

/** An order from the club or from the Loja, as "Exportar detalhado" needs it. */
export interface ExportOrder {
	/** Whose order it is, by the keys of [OrderExport.ownerColumns]. */
	readonly owner: Readonly<Record<string, string>>;
	readonly items: readonly ExportOrderItem[];
	/** The section of the list it is in, one of [OrderExport.sections]. */
	readonly section: string;
	/** Status and payment, as shown. */
	readonly status: string;
	readonly payment: string;
	readonly totalAmount: number;
}

/** What one list of orders exports in detail, and what it is called. */
export interface OrderExport {
	/** Heading of the printed list. */
	readonly title: string;
	/** What the CSV's name starts with. */
	readonly fileName: string;
	/** The columns that say whose order each one is. */
	readonly ownerColumns: readonly ExportColumn[];
	/** The sections of the list, to export only one. */
	readonly sections: { value: string; label: string }[];
	readonly orders: readonly ExportOrder[];
}

/** The detailed export of the orders of athletes and coaches. */
export function clubOrderExport(orders: readonly EquipmentOrderResponse[]): OrderExport {
	return {
		title: t("admin.equipment.title"),
		fileName: "equipamentos",
		ownerColumns: [{ key: "recipient", label: t("admin.equipment.exportColumns.recipient") }],
		sections: orderStatusOptions,
		orders: orders.map((order) => ({
			owner: { recipient: recipientOf(order) },
			items: order.items,
			section: order.status,
			status: statusLabel("equipmentOrder", order.status),
			payment: statusLabel("equipmentPayment", order.paymentStatus ?? "NOT_INVOICED"),
			totalAmount: order.totalAmount,
		})),
	};
}
