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
