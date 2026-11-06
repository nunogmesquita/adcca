import { useState } from "react";
import {
	type FinancialExportRow,
	type FinancialPeriod,
	fetchFinancialExport,
} from "@/api/dashboard";
import { type ExportColumn, ExportDialog } from "@/components/table/ExportDialog";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface FinancialReportExportDialogProps {
	open: boolean;
	onClose: () => void;
	period: FinancialPeriod;
	customFrom: string;
	customTo: string;
	season?: string;
}

type ReportType = "REVENUE" | "COST" | "ALL";

const EXPORT_COLUMNS: ExportColumn[] = [
	{ key: "date", label: t("admin.financial.export.colDate") },
	{ key: "source", label: t("admin.financial.export.colSource") },
	{ key: "category", label: t("admin.financial.export.colCategory") },
	{ key: "description", label: t("admin.financial.export.colDescription") },
	{ key: "type", label: t("admin.financial.export.colType") },
	{ key: "amount", label: t("admin.financial.export.colAmount") },
];

export function FinancialReportExportDialog({
	open,
	onClose,
	period,
	customFrom,
	customTo,
	season,
}: Readonly<FinancialReportExportDialogProps>) {
	const [reportType, setReportType] = useState<ReportType>("ALL");
	const [loading, setLoading] = useState(false);
	const [exportData, setExportData] = useState<Record<string, string>[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	async function handleFetch() {
		setLoading(true);
		setError(null);
		try {
			const typeFilter = reportType === "ALL" ? undefined : reportType;
			const from = period === "CUSTOM" ? customFrom : undefined;
			const to = period === "CUSTOM" ? customTo : undefined;
			const seasonArg = period === "BY_SEASON" ? season : undefined;
			const rows = await fetchFinancialExport(period, from, to, typeFilter, seasonArg);
			const mapped = rows.map(mapRowToExport);
			setExportData(mapped);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.export") }),
			);
		} finally {
			setLoading(false);
		}
	}

	function handleClose() {
		setExportData(null);
		setError(null);
		onClose();
	}

	// If we have data, show the ExportDialog (column selection + format)
	if (exportData) {
		return (
			<ExportDialog
				title={t("admin.financial.export.title")}
				columns={EXPORT_COLUMNS}
				defaultSelected={EXPORT_COLUMNS.map((c) => c.key)}
				data={exportData}
				onClose={handleClose}
			/>
		);
	}

	return (
		<Dialog open={open} onClose={handleClose} title={t("admin.financial.export.title")}>
			<div className="space-y-4">
				<div>
					<label
						htmlFor="report-type"
						className="block text-sm font-medium text-on-surface-variant"
					>
						{t("admin.financial.export.reportType")}
					</label>
					<select
						id="report-type"
						value={reportType}
						onChange={(e) => setReportType(e.target.value as ReportType)}
						className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-on-surface focus:outline-none"
					>
						<option value="ALL">{t("admin.financial.export.all")}</option>
						<option value="REVENUE">{t("admin.financial.export.revenue")}</option>
						<option value="COST">{t("admin.financial.export.costs")}</option>
					</select>
				</div>

				{error && <p className="text-sm text-primary">{error}</p>}

				<div className="flex justify-end gap-3 pt-2">
					<Button variant="outline" onClick={handleClose}>
						{t("common.cancel")}
					</Button>
					<Button onClick={handleFetch} disabled={loading}>
						{loading ? t("admin.financial.export.generating") : t("common.continue")}
					</Button>
				</div>
			</div>
		</Dialog>
	);
}

function mapRowToExport(row: FinancialExportRow): Record<string, string> {
	return {
		date: row.date,
		source: row.source,
		category: row.category,
		description: row.description,
		type:
			row.type === "REVENUE"
				? t("admin.financial.categories.revenue")
				: t("admin.financial.categories.cost"),
		amount: row.amount.toFixed(2),
	};
}
