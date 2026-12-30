import { useState } from "react";
import { Button } from "@/components/ui";
import { FormDialog } from "@/components/ui/FormDialog";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { t } from "@/i18n";
import { downloadCsv } from "./csv";
import { type ExportFormat, FormatChoice } from "./FormatChoice";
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

/** Exports a list as CSV or PDF, with the columns and the rows that are picked. */
export function ExportDialog({
	title,
	columns,
	defaultSelected,
	pinnedColumns = [],
	data: allData,
	subsets = [],
	onClose,
}: Readonly<ExportDialogProps>) {
	const [selectedCols, setSelectedCols] = useState<ReadonlySet<string>>(new Set(defaultSelected));
	const [format, setFormat] = useState<ExportFormat>("csv");
	// Which subset narrows the rows ("" = all of them) and the options picked within it.
	const [subsetKey, setSubsetKey] = useState("");
	const [pickedByKey, setPickedByKey] = useState<Record<string, ReadonlySet<string>>>({});
	const subset = subsets.find((s) => s.key === subsetKey);
	const picked = pickedByKey[subsetKey] ?? new Set<string>();
	const data = subset
		? allData.filter((row) => [...picked].some((value) => subset.matches(row, value)))
		: allData;

	async function exportRows() {
		const exportCols = columns.filter((c) => selectedCols.has(c.key));
		const headers = exportCols.map((c) => c.label);
		const rows = data.map((row) => exportCols.map((col) => row[col.key] ?? ""));

		if (format === "csv") downloadCsv(`${title}.csv`, headers, rows);
		else await downloadPdf(title, headers, rows);
		onClose();
	}

	return (
		<FormDialog
			title={t("table.exportTitle")}
			description={title}
			submitLabel={t("table.exportBtn", { format: format.toUpperCase() })}
			submittingLabel={t("common.processing")}
			submitDisabled={data.length === 0}
			onSubmit={exportRows}
			onClose={onClose}
		>
			<FormatChoice value={format} onChange={setFormat} />

			{subsets.length > 0 && (
				<div>
					<p className="mb-2 text-xs font-medium text-text-light">{t("table.exportRowsLabel")}</p>
					<SegmentedControl
						legend={t("table.exportRowsLabel")}
						name="export-rows"
						options={[
							{ value: "", label: t("table.exportRowsAll") },
							...subsets.map((s) => ({ value: s.key, label: s.label })),
						]}
						value={subsetKey}
						onChange={setSubsetKey}
					/>
					{subset && (
						<CheckGrid
							options={subset.options}
							picked={picked}
							onChange={(next) => setPickedByKey((prev) => ({ ...prev, [subsetKey]: next }))}
							className="mt-2 max-h-40"
						/>
					)}
				</div>
			)}

			<CheckGrid
				label={t("table.exportFieldsLabel")}
				options={columns.map((c) => ({ value: c.key, label: c.label }))}
				picked={selectedCols}
				// A file has at least one column.
				onChange={(next) => next.size > 0 && setSelectedCols(next)}
				pinned={pinnedColumns}
				cleared={pinnedColumns.length > 0 ? pinnedColumns : columns.slice(0, 1).map((c) => c.key)}
				className="max-h-60"
			/>

			<p className="text-xs text-text-light">
				{t("table.exportRecordsInfo", {
					count: String(data.length),
					fields: String(selectedCols.size),
				})}
			</p>
		</FormDialog>
	);
}

interface CheckGridProps {
	label?: string;
	options: readonly { value: string; label: string }[];
	picked: ReadonlySet<string>;
	onChange: (picked: ReadonlySet<string>) => void;
	/** Always ticked. */
	pinned?: readonly string[];
	/** What "Limpar" leaves ticked. */
	cleared?: readonly string[];
	className: string;
}

/** Boxes to tick one by one, all at once, or none. */
function CheckGrid({
	label,
	options,
	picked,
	onChange,
	pinned = [],
	cleared = [],
	className,
}: Readonly<CheckGridProps>) {
	function toggle(value: string) {
		const next = new Set(picked);
		if (!next.delete(value)) next.add(value);
		onChange(next);
	}

	return (
		<div>
			<div className="flex items-center gap-2">
				<p className="mr-auto text-xs font-medium text-text-light">{label}</p>
				<Button
					variant="ghost"
					size="sm"
					onClick={() => onChange(new Set(options.map((o) => o.value)))}
				>
					{t("table.exportAll")}
				</Button>
				<Button variant="ghost" size="sm" onClick={() => onChange(new Set(cleared))}>
					{t("table.exportClear")}
				</Button>
			</div>
			<div
				className={`mt-2 grid grid-cols-2 gap-1 overflow-y-auto rounded border border-border p-2 sm:grid-cols-3 ${className}`}
			>
				{options.map((option) => {
					const isPinned = pinned.includes(option.value);
					return (
						<label
							key={option.value}
							className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs ${isPinned ? "opacity-60" : "cursor-pointer hover:bg-bg-light"}`}
						>
							<input
								type="checkbox"
								checked={picked.has(option.value)}
								onChange={() => toggle(option.value)}
								disabled={isPinned}
								className="checkbox-primary"
							/>
							{option.label}
						</label>
					);
				})}
			</div>
		</div>
	);
}

/** One table under the title and the date, with the club's logo when it can be loaded. */
async function downloadPdf(title: string, headers: string[], rows: string[][]) {
	const { jsPDF, autoTable } = await loadPdfTable();
	const doc = new jsPDF({ orientation: headers.length > 5 ? "landscape" : "portrait" });

	const logo = await loadImageAsBase64("/images/logo-adcca.png").catch(() => null);
	if (logo) {
		const size = 20;
		doc.addImage(logo, "PNG", doc.internal.pageSize.getWidth() - size - 14, 10, size, size);
	}
	const top = logo ? 18 : 15;
	doc.setFontSize(14);
	doc.text(title, 14, top);
	doc.setFontSize(9);
	doc.text(
		t("table.exportExportedAt", { date: new Date().toLocaleDateString("pt-PT") }),
		14,
		top + 7,
	);

	autoTable(doc, {
		head: [headers],
		body: rows,
		startY: logo ? 35 : 28,
		styles: { fontSize: 8, cellPadding: 2 },
		headStyles: { fillColor: [79, 70, 119] },
	});
	doc.save(`${title}.pdf`);
}

// --- Print utility (uses hidden iframe, no new tab) ---

/** Prints a table. The columns in [imageColumns] show their picture (40x40) instead of its address. */
export function printTable(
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
