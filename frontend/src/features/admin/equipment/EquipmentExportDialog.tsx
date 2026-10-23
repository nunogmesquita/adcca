import { useMemo, useState } from "react";
import type { EquipmentOrderResponse } from "@/api/equipment";
import { csvRow } from "@/components/table/csv";
import {
	type ExportColumn,
	printTable,
	printTableWithImages,
} from "@/components/table/ExportDialog";
import { Button } from "@/components/ui";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { PAYMENT_STATUS_LABELS, STATUS_LABELS } from "./equipmentOrders.utils";

type ExportMode = "per-order" | "per-item";

interface EquipmentExportDialogProps {
	open: boolean;
	onClose: () => void;
	orders: EquipmentOrderResponse[];
}

export function EquipmentExportDialog({
	open,
	onClose,
	orders,
}: Readonly<EquipmentExportDialogProps>) {
	const [mode, setMode] = useState<ExportMode>("per-order");
	const [statusFilter, setStatusFilter] = useState("");

	const filteredOrders = useMemo(() => {
		if (!statusFilter) return orders;
		return orders.filter((o) => o.status === statusFilter);
	}, [orders, statusFilter]);

	// Mode A: per order
	const perOrderColumns: ExportColumn[] = [
		{ key: "recipient", label: t("admin.equipment.exportColumns.recipient") },
		{ key: "items", label: t("admin.equipment.exportColumns.items") },
		{ key: "status", label: t("admin.equipment.exportColumns.status") },
		{ key: "paymentStatus", label: t("admin.equipment.exportColumns.payment") },
		{ key: "total", label: t("admin.equipment.exportColumns.total") },
	];

	const perOrderData = useMemo(
		() =>
			filteredOrders.map((order) => ({
				recipient: order.athleteName ?? order.coachName ?? order.recipientName ?? "—",
				items: order.items
					.map((i) => {
						const size = i.size ? ` (${i.size})` : "";
						return `${i.name}${size} x${i.quantity}`;
					})
					.join(", "),
				status: STATUS_LABELS[order.status] ?? order.status,
				paymentStatus: PAYMENT_STATUS_LABELS[order.paymentStatus ?? "NOT_INVOICED"] ?? "",
				total: t("common.currency.eur", { amount: order.totalAmount.toFixed(2) }),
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
		return [...map.values()]
			.sort((a, b) => a.name.localeCompare(b.name, "pt"))
			.map((i) => ({
				imageUrl: i.imageUrl,
				name: i.name,
				size: i.size,
				quantity: String(i.quantity),
			}));
	}, [filteredOrders]);

	function handleExport() {
		const columns = mode === "per-order" ? perOrderColumns : perItemColumns;
		const data: Record<string, string>[] = mode === "per-order" ? perOrderData : perItemData;
		if (mode === "per-item") {
			printTableWithImages(t("admin.equipment.title"), columns, data, ["imageUrl"]);
		} else {
			printTable(t("admin.equipment.title"), columns, data);
		}
		onClose();
	}

	function handleCsv() {
		const columns = mode === "per-order" ? perOrderColumns : perItemColumns;
		const data: Record<string, string>[] = mode === "per-order" ? perOrderData : perItemData;
		const header = csvRow(
			columns.map((c) => c.label),
			";",
		);
		const rows = data.map((row) =>
			csvRow(
				columns.map((c) => row[c.key] ?? ""),
				";",
			),
		);
		const csv = [header, ...rows].join("\n");
		const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `equipamentos_${mode}_${todayIso()}.csv`;
		a.click();
		URL.revokeObjectURL(url);
		onClose();
	}

	return (
		<Dialog
			open={open}
			onClose={onClose}
			title={t("admin.equipment.exportTitle")}
			maxWidth="max-w-lg"
		>
			<div className="space-y-4">
				{/* Mode selection */}
				<div className="space-y-2">
					<span className="text-sm font-medium text-on-surface-variant">
						{t("admin.equipment.exportMode")}
					</span>
					<div className="flex gap-2">
						<Button
							size="sm"
							variant={mode === "per-order" ? "primary" : "outline"}
							onClick={() => setMode("per-order")}
						>
							{t("admin.equipment.exportPerOrder")}
						</Button>
						<Button
							size="sm"
							variant={mode === "per-item" ? "primary" : "outline"}
							onClick={() => setMode("per-item")}
						>
							{t("admin.equipment.exportPerItem")}
						</Button>
					</div>
				</div>

				{/* Status filter */}
				<div className="space-y-2">
					<label
						htmlFor="export-status-filter"
						className="text-sm font-medium text-on-surface-variant"
					>
						{t("admin.equipment.exportStatusFilter")}
					</label>
					<select
						id="export-status-filter"
						value={statusFilter}
						onChange={(e) => setStatusFilter(e.target.value)}
						className="w-full rounded border border-border bg-surface px-3 py-2 text-sm"
					>
						<option value="">{t("common.all")}</option>
						<option value="PENDING">{t("admin.equipment.status.PENDING")}</option>
						<option value="AWAITING">{t("admin.equipment.status.AWAITING")}</option>
						<option value="COMPLETED">{t("admin.equipment.status.COMPLETED")}</option>
						<option value="CANCELLED">{t("admin.equipment.status.CANCELLED")}</option>
					</select>
				</div>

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
