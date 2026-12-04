import { downloadBlob } from "@/utils/pdfUtils";

/**
 * CSV encoding shared by every export. Cells are always quoted, and a cell that a spreadsheet would
 * read as a formula (it starts with `=`, `+`, `-`, `@`, a tab or a carriage return) gets a leading
 * apostrophe, so names typed into public forms cannot run formulas when an admin opens the file in
 * Excel. Plain numbers such as `-12.50` are left alone.
 */
const FORMULA_START = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[-+]?\d+([.,]\d+)?$/;

export function csvCell(value: string): string {
	const safe = FORMULA_START.test(value) && !PLAIN_NUMBER.test(value) ? `'${value}` : value;
	return `"${safe.replaceAll('"', '""')}"`;
}

export function csvRow(cells: readonly string[], separator: string): string {
	return cells.map(csvCell).join(separator);
}

/** Portuguese Excel splits a CSV into columns on `;`; a `,` would land everything in one column. */
export const CSV_SEPARATOR = ";";

/** The whole file: a BOM (so Excel reads UTF-8), the header row, then the rows. */
export function csvContent(
	headers: readonly string[],
	rows: readonly (readonly string[])[],
): string {
	const lines = [headers, ...rows].map((row) => csvRow(row, CSV_SEPARATOR));
	return `\uFEFF${lines.join("\n")}`;
}

/** Every admin export downloads its CSV this way, so they all open the same in Excel. */
export function downloadCsv(
	filename: string,
	headers: readonly string[],
	rows: readonly (readonly string[])[],
) {
	downloadBlob(
		new Blob([csvContent(headers, rows)], { type: "text/csv;charset=utf-8;" }),
		filename,
	);
}
