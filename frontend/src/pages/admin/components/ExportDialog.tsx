import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useState } from "react";

export interface ExportColumn {
	key: string;
	label: string;
}

export interface ExportDialogProps {
	title: string;
	columns: ExportColumn[];
	defaultSelected: string[];
	pinnedColumns?: string[];
	data: Record<string, string>[];
	onClose: () => void;
}

type ExportFormat = "csv" | "pdf";

export function ExportDialog({
	title,
	columns,
	defaultSelected,
	pinnedColumns = [],
	data,
	onClose,
}: Readonly<ExportDialogProps>) {
	const [selectedCols, setSelectedCols] = useState<Set<string>>(new Set(defaultSelected));
	const [format, setFormat] = useState<ExportFormat>("csv");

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
			exportPDF();
		}
		onClose();
	}

	function exportCSV() {
		const exportCols = getExportColumns();
		const headers = exportCols.map((c) => c.label);
		const rows = getExportData();

		const csvContent = [
			headers.map(escapeCsvField).join(";"),
			...rows.map((row) => row.map(escapeCsvField).join(";")),
		].join("\n");

		// BOM for Excel to recognize UTF-8
		const bom = "\uFEFF";
		const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
		downloadBlob(blob, `${title}.csv`);
	}

	async function exportPDF() {
		const exportCols = getExportColumns();
		const headers = exportCols.map((c) => c.label);
		const rows = getExportData();

		const doc = new jsPDF({ orientation: exportCols.length > 5 ? "landscape" : "portrait" });

		// Try to load logo
		let startY = 28;
		try {
			const logoData = await loadImageAsBase64("/logo-adcca.png");
			doc.addImage(logoData, "PNG", 14, 10, 20, 20);
			doc.setFontSize(14);
			doc.text(title, 38, 18);
			doc.setFontSize(9);
			doc.text(`Exportado em ${new Date().toLocaleDateString("pt-PT")}`, 38, 25);
			startY = 35;
		} catch {
			doc.setFontSize(14);
			doc.text(title, 14, 15);
			doc.setFontSize(9);
			doc.text(`Exportado em ${new Date().toLocaleDateString("pt-PT")}`, 14, 22);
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
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">Exportar dados</h3>
				<p className="mt-1 text-sm text-text-light">{title}</p>

				{/* Format selection */}
				<div className="mt-4 flex gap-3">
					<label className="flex items-center gap-2 text-sm font-medium text-gray-800 cursor-pointer">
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
					<label className="flex items-center gap-2 text-sm font-medium text-gray-800 cursor-pointer">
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

				{/* Column selection */}
				<div className="mt-4">
					<div className="flex items-center justify-between">
						<p className="text-xs font-medium text-text-light">Campos a exportar:</p>
						<div className="flex gap-2">
							<button
								type="button"
								onClick={selectAll}
								className="text-xs text-primary hover:underline cursor-pointer"
							>
								Todos
							</button>
							<button
								type="button"
								onClick={clearSelection}
								className="text-xs text-text-light hover:underline cursor-pointer"
							>
								Limpar
							</button>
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
					{data.length} registos · {selectedCols.size} campos selecionados
				</p>

				{/* Actions */}
				<div className="mt-5 flex justify-end gap-3">
					<button
						type="button"
						onClick={onClose}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
					<button
						type="button"
						onClick={handleExport}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
					>
						Exportar {format.toUpperCase()}
					</button>
				</div>
			</div>
		</div>
	);
}

// --- Print utility (uses hidden iframe, no new tab) ---

export function printTable(title: string, columns: ExportColumn[], data: Record<string, string>[]) {
	const html = `
		<!DOCTYPE html>
		<html lang="pt">
		<head>
			<meta charset="UTF-8" />
			<title>${title}</title>
			<style>
				body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 20px; }
				h1 { font-size: 18px; margin-bottom: 4px; }
				.subtitle { font-size: 11px; color: #666; margin-bottom: 16px; }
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
			<h1>${title}</h1>
			<p class="subtitle">Impresso em ${new Date().toLocaleDateString("pt-PT")} · ${data.length} registos</p>
			<table>
				<thead>
					<tr>${columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}</tr>
				</thead>
				<tbody>
					${data.map((row) => `<tr>${columns.map((c) => `<td>${escapeHtml(row[c.key] ?? "")}</td>`).join("")}</tr>`).join("")}
				</tbody>
			</table>
		</body>
		</html>
	`;

	// Use a hidden iframe to avoid opening a new tab
	const iframe = document.createElement("iframe");
	iframe.style.position = "fixed";
	iframe.style.left = "-9999px";
	iframe.style.top = "-9999px";
	iframe.style.width = "0";
	iframe.style.height = "0";
	document.body.appendChild(iframe);

	const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
	if (iframeDoc) {
		iframeDoc.open();
		iframeDoc.write(html);
		iframeDoc.close();

		let printed = false;
		function doPrint() {
			if (printed) return;
			printed = true;
			iframe.contentWindow?.focus();
			iframe.contentWindow?.print();
			setTimeout(() => {
				if (iframe.parentNode) document.body.removeChild(iframe);
			}, 1000);
		}

		iframe.onload = doPrint;
		// Fallback if onload doesn't fire (content already written synchronously)
		setTimeout(doPrint, 300);
	}
}

// --- Helpers ---

function escapeCsvField(value: string): string {
	if (value.includes(";") || value.includes('"') || value.includes("\n")) {
		return `"${value.replace(/"/g, '""')}"`;
	}
	return value;
}

function escapeHtml(str: string): string {
	return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function downloadBlob(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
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
