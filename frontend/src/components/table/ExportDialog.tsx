import { useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { t } from "@/i18n";
import { csvRow } from "./csv";
import { loadPdfTable } from "./pdfTable";

export interface ExportColumn {
	key: string;
	label: string;
}

/** A way to narrow the export to some rows, e.g. "by sport" or "by person". */
export interface ExportSubset {
	key: string;
	label: string;
	options: { value: string; label: string }[];
	/** Whether a row belongs to the picked option. A row is kept when it matches any picked option. */
	matches: (row: Record<string, string>, value: string) => boolean;
}

export interface ExportDialogProps {
	title: string;
	columns: ExportColumn[];
	defaultSelected: string[];
	pinnedColumns?: string[];
	data: Record<string, string>[];
	subsets?: ExportSubset[];
	onClose: () => void;
}

type ExportFormat = "csv" | "pdf";

export function ExportDialog({
	title,
	columns,
	defaultSelected,
	pinnedColumns = [],
	data: allData,
	subsets = [],
	onClose,
}: Readonly<ExportDialogProps>) {
	const [selectedCols, setSelectedCols] = useState<Set<string>>(new Set(defaultSelected));
	const [format, setFormat] = useState<ExportFormat>("csv");
	// Which subset narrows the rows ("" = all of them) and the options picked within it.
	const [subsetKey, setSubsetKey] = useState("");
	const [pickedByKey, setPickedByKey] = useState<Record<string, Set<string>>>({});
	const subset = subsets.find((s) => s.key === subsetKey);
	const picked = pickedByKey[subsetKey] ?? new Set<string>();
	const data = subset
		? allData.filter((row) => [...picked].some((value) => subset.matches(row, value)))
		: allData;

	function setPicked(next: Set<string>) {
		setPickedByKey((prev) => ({ ...prev, [subsetKey]: next }));
	}

	function togglePicked(value: string) {
		const next = new Set(picked);
		if (next.has(value)) next.delete(value);
		else next.add(value);
		setPicked(next);
	}

	function toggleCol(key: string) {
		if (pinnedColumns.includes(key)) return;
		const next = new Set(selectedCols);
		if (next.has(key)) {
			if (next.size > 1) next.delete(key);
		} else {
			next.add(key);
		}
		setSelectedCols(next);
	}

	function selectAll() {
		setSelectedCols(new Set(columns.map((c) => c.key)));
	}

	function clearSelection() {
		// Keep pinned columns
		setSelectedCols(new Set(pinnedColumns.length > 0 ? pinnedColumns : [columns[0]?.key ?? ""]));
	}

	function getExportColumns() {
		return columns.filter((c) => selectedCols.has(c.key));
	}

	function getExportData() {
		const exportCols = getExportColumns();
		return data.map((row) => exportCols.map((col) => row[col.key] ?? ""));
	}

	function handleExport() {
		if (format === "csv") {
			exportCSV();
		} else {
			void exportPDF();
		}
		onClose();
	}

	function exportCSV() {
		const exportCols = getExportColumns();
		const headers = exportCols.map((c) => c.label);
		const rows = getExportData();

		const csvContent = [csvRow(headers, ";"), ...rows.map((row) => csvRow(row, ";"))].join("\n");

		// BOM for Excel to recognize UTF-8
		const bom = "\uFEFF";
		const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
		downloadBlob(blob, `${title}.csv`);
	}

	async function exportPDF() {
		const exportCols = getExportColumns();
		const headers = exportCols.map((c) => c.label);
		const rows = getExportData();

		const orientation = exportCols.length > 5 ? "landscape" : "portrait";
		const { jsPDF, autoTable } = await loadPdfTable();
		const doc = new jsPDF({ orientation });
		const pageWidth = doc.internal.pageSize.getWidth();

		// Try to load logo (top-right corner)
		let startY = 28;
		try {
			const logoData = await loadImageAsBase64("/images/logo-adcca.png");
			const logoSize = 20;
			doc.addImage(logoData, "PNG", pageWidth - logoSize - 14, 10, logoSize, logoSize);
			doc.setFontSize(14);
			doc.text(title, 14, 18);
			doc.setFontSize(9);
			doc.text(
				t("table.exportExportedAt", { date: new Date().toLocaleDateString("pt-PT") }),
				14,
				25,
			);
			startY = 35;
		} catch {
			doc.setFontSize(14);
			doc.text(title, 14, 15);
			doc.setFontSize(9);
			doc.text(
				t("table.exportExportedAt", { date: new Date().toLocaleDateString("pt-PT") }),
				14,
				22,
			);
		}

		autoTable(doc, {
			head: [headers],
			body: rows,
			startY,
			styles: { fontSize: 8, cellPadding: 2 },
			headStyles: { fillColor: [79, 70, 119] },
		});

		doc.save(`${title}.pdf`);
	}

	return (
		<Dialog
			open={true}
			onClose={onClose}
			title={t("table.exportTitle")}
			description={title}
			maxWidth="max-w-lg"
		>
			{/* Format selection */}
			<div className="flex gap-3">
				<label className="flex items-center gap-2 text-sm font-medium text-on-surface cursor-pointer">
					<input
						type="radio"
						name="format"
						value="csv"
						checked={format === "csv"}
						onChange={() => setFormat("csv")}
						className="h-4 w-4 text-primary"
					/>
					<span>CSV</span>
				</label>
				<label className="flex items-center gap-2 text-sm font-medium text-on-surface cursor-pointer">
					<input
						type="radio"
						name="format"
						value="pdf"
						checked={format === "pdf"}
						onChange={() => setFormat("pdf")}
						className="h-4 w-4 text-primary"
					/>
					<span>PDF</span>
				</label>
			</div>

			{subsets.length > 0 && (
				<div className="mt-4">
					<p className="text-xs font-medium text-text-light">{t("table.exportRowsLabel")}</p>
					<div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
						{[{ key: "", label: t("table.exportRowsAll") }, ...subsets].map((s) => (
							<label
								key={s.key || "all"}
								className="flex items-center gap-2 text-sm font-medium text-on-surface cursor-pointer"
							>
								<input
									type="radio"
									name="rows-subset"
									checked={subsetKey === s.key}
									onChange={() => setSubsetKey(s.key)}
									className="h-4 w-4 text-primary"
								/>
								<span>{s.label}</span>
							</label>
						))}
					</div>
					{subset && (
						<div className="mt-2">
							<div className="flex justify-end gap-2">
								<Button
									variant="ghost"
									size="sm"
									onClick={() => setPicked(new Set(subset.options.map((o) => o.value)))}
								>
									{t("table.exportAll")}
								</Button>
								<Button variant="ghost" size="sm" onClick={() => setPicked(new Set())}>
									{t("table.exportClear")}
								</Button>
							</div>
							<div className="mt-1 grid grid-cols-2 gap-1 sm:grid-cols-3 max-h-[160px] overflow-y-auto rounded border border-border p-2">
								{subset.options.map((option) => (
									<label
										key={option.value}
										className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs hover:bg-bg-light"
									>
										<input
											type="checkbox"
											checked={picked.has(option.value)}
											onChange={() => togglePicked(option.value)}
											className="h-3.5 w-3.5 rounded border-border text-primary"
										/>
										{option.label}
									</label>
								))}
							</div>
						</div>
					)}
				</div>
			)}

			{/* Column selection */}
			<div className="mt-4">
				<div className="flex items-center justify-between">
					<p className="text-xs font-medium text-text-light">{t("table.exportFieldsLabel")}</p>
					<div className="flex gap-2">
						<Button variant="ghost" size="sm" onClick={selectAll}>
							{t("table.exportAll")}
						</Button>
						<Button variant="ghost" size="sm" onClick={clearSelection}>
							{t("table.exportClear")}
						</Button>
					</div>
				</div>
				<div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3 max-h-[240px] overflow-y-auto rounded border border-border p-2">
					{columns.map((col) => {
						const isPinned = pinnedColumns.includes(col.key);
						return (
							<label
								key={col.key}
								className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs ${isPinned ? "opacity-60" : "cursor-pointer hover:bg-bg-light"}`}
							>
								<input
									type="checkbox"
									checked={selectedCols.has(col.key)}
									onChange={() => toggleCol(col.key)}
									disabled={isPinned}
									className="h-3.5 w-3.5 rounded border-border text-primary"
								/>
								{col.label}
							</label>
						);
					})}
				</div>
			</div>

			{/* Info */}
			<p className="mt-3 text-xs text-text-light">
				{t("table.exportRecordsInfo", {
					count: String(data.length),
					fields: String(selectedCols.size),
				})}
			</p>

			{/* Actions */}
			<div className="mt-5 flex justify-end gap-3">
				<Button variant="outline" onClick={onClose}>
					{t("common.cancel")}
				</Button>
				<Button onClick={handleExport} disabled={data.length === 0}>
					{t("table.exportBtn", { format: format.toUpperCase() })}
				</Button>
			</div>
		</Dialog>
	);
}

// --- Print utility (uses hidden iframe, no new tab) ---

export function printTable(title: string, columns: ExportColumn[], data: Record<string, string>[]) {
	const headerCells = columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("");
	const bodyRows = data
		.map((row) => {
			const cells = columns.map((c) => `<td>${escapeHtml(row[c.key] ?? "")}</td>`).join("");
			return `<tr>${cells}</tr>`;
		})
		.join("");
	const printDate = new Date().toLocaleDateString("pt-PT");

	const html = `
		<!DOCTYPE html>
		<html lang="pt">
		<head>
			<meta charset="UTF-8" />
			<title>${escapeHtml(title)}</title>
			<style>
				body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 20px; }
				.header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
				.header-left h1 { font-size: 18px; margin: 0 0 4px 0; }
				.header-left .subtitle { font-size: 11px; color: #666; margin: 0; }
				.header-logo { width: 50px; height: 50px; object-fit: contain; }
				table { width: 100%; border-collapse: collapse; font-size: 11px; }
				th { background: #f3f4f6; text-align: left; padding: 6px 8px; border: 1px solid #e5e7eb; font-weight: 600; }
				td { padding: 5px 8px; border: 1px solid #e5e7eb; }
				tr:nth-child(even) { background: #f9fafb; }
				@media print {
					body { padding: 0; }
					@page { margin: 1cm; }
				}
			</style>
		</head>
		<body>
			<div class="header">
				<div class="header-left">
					<h1>${escapeHtml(title)}</h1>
					<p class="subtitle">${t("table.exportPrintedAt", { date: printDate, count: String(data.length) })}</p>
				</div>
				<img src="/images/logo-adcca.png" class="header-logo" alt="ADCCA" />
			</div>
			<table>
				<thead>
					<tr>${headerCells}</tr>
				</thead>
				<tbody>
					${bodyRows}
				</tbody>
			</table>
		</body>
		</html>
	`;

	printViaIframe(html);
}

/**
 * Print utility with image support. Columns with keys listed in `imageColumns`
 * will be rendered as <img> thumbnails (40x40) instead of text.
 */
export function printTableWithImages(
	title: string,
	columns: ExportColumn[],
	data: Record<string, string>[],
	imageColumns: string[] = [],
) {
	const headerCells = columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("");
	const bodyRows = data
		.map((row) => {
			const cells = columns
				.map((c) => {
					const value = row[c.key] ?? "";
					if (imageColumns.includes(c.key) && value) {
						return `<td class="img-cell"><img src="${escapeHtml(value)}" width="40" height="40" style="object-fit:cover;border-radius:4px;" alt="" /></td>`;
					}
					return `<td>${escapeHtml(value)}</td>`;
				})
				.join("");
			return `<tr>${cells}</tr>`;
		})
		.join("");
	const printDate = new Date().toLocaleDateString("pt-PT");

	const html = `
		<!DOCTYPE html>
		<html lang="pt">
		<head>
			<meta charset="UTF-8" />
			<title>${escapeHtml(title)}</title>
			<style>
				body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 20px; }
				.header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
				.header-left h1 { font-size: 18px; margin: 0 0 4px 0; }
				.header-left .subtitle { font-size: 11px; color: #666; margin: 0; }
				.header-logo { width: 50px; height: 50px; object-fit: contain; }
				table { width: 100%; border-collapse: collapse; font-size: 11px; }
				th { background: #f3f4f6; text-align: left; padding: 6px 8px; border: 1px solid #e5e7eb; font-weight: 600; }
				td { padding: 5px 8px; border: 1px solid #e5e7eb; vertical-align: middle; }
				td.img-cell { padding: 3px 8px; width: 50px; }
				tr:nth-child(even) { background: #f9fafb; }
				@media print {
					body { padding: 0; }
					@page { margin: 1cm; }
				}
			</style>
		</head>
		<body>
			<div class="header">
				<div class="header-left">
					<h1>${escapeHtml(title)}</h1>
					<p class="subtitle">${t("table.exportPrintedAt", { date: printDate, count: String(data.length) })}</p>
				</div>
				<img src="/images/logo-adcca.png" class="header-logo" alt="ADCCA" />
			</div>
			<table>
				<thead>
					<tr>${headerCells}</tr>
				</thead>
				<tbody>
					${bodyRows}
				</tbody>
			</table>
		</body>
		</html>
	`;

	printViaIframe(html);
}

// --- Helpers ---

/** Creates a hidden iframe, injects the given HTML, and triggers the browser print dialog. */
function printViaIframe(html: string) {
	const iframe = document.createElement("iframe");
	iframe.style.position = "fixed";
	iframe.style.left = "-9999px";
	iframe.style.top = "-9999px";
	iframe.style.width = "0";
	iframe.style.height = "0";
	iframe.srcdoc = html;
	document.body.appendChild(iframe);

	let printed = false;
	function doPrint() {
		if (printed) return;
		printed = true;
		iframe.contentWindow?.focus();
		iframe.contentWindow?.print();
		setTimeout(() => {
			if (iframe.parentNode) iframe.remove();
		}, 1000);
	}

	iframe.onload = doPrint;
	// Fallback if onload doesn't fire
	setTimeout(doPrint, 300);
}

function escapeHtml(str: string): string {
	return str
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

function downloadBlob(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

function loadImageAsBase64(url: string): Promise<string> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => {
			const canvas = document.createElement("canvas");
			canvas.width = img.width;
			canvas.height = img.height;
			const ctx = canvas.getContext("2d");
			if (!ctx) {
				reject(new Error("Canvas context not available"));
				return;
			}
			ctx.drawImage(img, 0, 0);
			resolve(canvas.toDataURL("image/png"));
		};
		img.onerror = () => reject(new Error("Failed to load image"));
		img.src = url;
	});
}
