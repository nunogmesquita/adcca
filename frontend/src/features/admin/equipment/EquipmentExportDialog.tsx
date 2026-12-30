import { useMemo, useState } from "react";
import { SelectField } from "@/components/form";
import { downloadCsv } from "@/components/table/csv";
import { type ExportColumn, printTable } from "@/components/table/ExportDialog";
import { Button } from "@/components/ui";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { byName } from "@/utils/portugueseOrder";
import type { OrderExport } from "./orderExport";
import { itemName, orderedText } from "./orderLists";

type ExportMode = "per-order" | "per-item";

interface EquipmentExportDialogProps extends OrderExport {
	readonly open: boolean;
	readonly onClose: () => void;
}

/**
 * "Exportar detalhado" of either list of orders: one row per order, or how many of each article all
 * of them come to, printed or as a CSV.
 */
export function EquipmentExportDialog({
	open,
	onClose,
	title,
	fileName,
	ownerColumns,
	sections,
	orders,
}: EquipmentExportDialogProps) {
	const [mode, setMode] = useState<ExportMode>("per-order");
	const [section, setSection] = useState("");

	const filteredOrders = useMemo(() => {
		if (!section) return orders;
		return orders.filter((o) => o.section === section);
	}, [orders, section]);

	// Mode A: per order
	const perOrderColumns: ExportColumn[] = [
		...ownerColumns,
		{ key: "items", label: t("admin.equipment.exportColumns.items") },
		{ key: "status", label: t("admin.equipment.exportColumns.status") },
		{ key: "delivered", label: t("admin.equipment.exportColumns.delivered") },
		{ key: "paymentStatus", label: t("admin.equipment.exportColumns.payment") },
		{ key: "total", label: t("admin.equipment.exportColumns.total") },
	];

	const perOrderData = useMemo(
		() =>
			filteredOrders.map((order) => ({
				...order.owner,
				items: orderedText(order.items),
				status: order.status,
				delivered: order.items
					.filter((i) => i.delivered)
					.map((i) => (i.deliveredOn ? `${itemName(i)} ${formatDate(i.deliveredOn)}` : itemName(i)))
					.join(", "),
				paymentStatus: order.payment,
				total: money(order.totalAmount),
			})),
		[filteredOrders],
	);

	// Mode B: aggregated per item (with image, no price)
	const perItemColumns: ExportColumn[] = [
		{ key: "imageUrl", label: t("admin.equipment.exportColumns.image") },
		{ key: "name", label: t("admin.equipment.exportColumns.item") },
		{ key: "size", label: t("admin.equipment.exportColumns.size") },
		{ key: "quantity", label: t("admin.equipment.exportColumns.quantity") },
	];

	const perItemData = useMemo(() => {
		const map = new Map<
			string,
			{ name: string; size: string; quantity: number; imageUrl: string }
		>();
		for (const order of filteredOrders) {
			for (const item of order.items) {
				const key = `${item.name}||${item.size ?? "—"}`;
				const existing = map.get(key);
				if (existing) {
					existing.quantity += item.quantity;
				} else {
					map.set(key, {
						name: item.name,
						size: item.size ?? "—",
						quantity: item.quantity,
						imageUrl: item.imageUrl ?? "",
					});
				}
			}
		}
		return [...map.values()].sort(byName).map((i) => ({
			imageUrl: i.imageUrl,
			name: i.name,
			size: i.size,
			quantity: String(i.quantity),
		}));
	}, [filteredOrders]);

	function handleExport() {
		const columns = mode === "per-order" ? perOrderColumns : perItemColumns;
		const data: Record<string, string>[] = mode === "per-order" ? perOrderData : perItemData;
		printTable(title, columns, data, ["imageUrl"]);
		onClose();
	}

	function handleCsv() {
		const columns = mode === "per-order" ? perOrderColumns : perItemColumns;
		const data: Record<string, string>[] = mode === "per-order" ? perOrderData : perItemData;
		downloadCsv(
			`${fileName}_${mode}_${todayIso()}.csv`,
			columns.map((c) => c.label),
			data.map((row) => columns.map((c) => row[c.key] ?? "")),
		);
		onClose();
	}

	return (
		<Dialog open={open} onClose={onClose} title={t("admin.equipment.exportTitle")}>
			<div className="space-y-4">
				{/* Mode selection */}
				<div className="space-y-2">
					<span className="text-sm font-medium text-on-surface-variant">
						{t("admin.equipment.exportMode")}
					</span>
					<SegmentedControl
						legend={t("admin.equipment.exportMode")}
						name="export-mode"
						options={[
							{ value: "per-order", label: t("admin.equipment.exportPerOrder") },
							{ value: "per-item", label: t("admin.equipment.exportPerItem") },
						]}
						value={mode}
						onChange={setMode}
					/>
				</div>

				{/* Status filter */}
				<SelectField
					label={t("admin.equipment.exportStatusFilter")}
					value={section}
					options={sections}
					onChange={setSection}
					nullable
					nullLabel={t("common.all")}
				/>

				{/* Preview info */}
				<div className="rounded-lg border border-border bg-bg-light p-3 text-xs text-text-light">
					{mode === "per-order"
						? t("admin.equipment.exportPerOrderDesc", {
								count: String(filteredOrders.length),
							})
						: t("admin.equipment.exportPerItemDesc", {
								count: String(perItemData.length),
							})}
				</div>
			</div>

			<DialogFooter>
				<Button variant="outline" onClick={onClose}>
					{t("common.cancel")}
				</Button>
				<Button variant="outline" onClick={handleCsv}>
					{t("admin.equipment.exportCsv")}
				</Button>
				<Button onClick={handleExport}>{t("common.print")}</Button>
			</DialogFooter>
		</Dialog>
	);
}
