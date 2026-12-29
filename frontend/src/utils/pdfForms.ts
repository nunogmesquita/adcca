import { downloadFilesZip } from "./documentDownload";
import { downloadBlob, printPdf } from "./pdfUtils";

// pdf-lib is loaded only when a PDF is built, so the pages that merely link to one stay light.
const loadPdfLib = () => import("pdf-lib");

const pdfBlob = (bytes: Uint8Array) =>
	new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });

/** One of the club's PDF forms, opened to be filled in. A field the file does not have is skipped. */
export async function openPdfForm(path: string) {
	const template = await (await fetch(path)).arrayBuffer();
	const pdf = await (await loadPdfLib()).PDFDocument.load(template);
	const form = pdf.getForm();

	function setText(name: string, value: string | null | undefined) {
		if (!value) return;
		try {
			form.getTextField(name).setText(value);
		} catch {
			// field not found — ignore
		}
	}

	function setCheckBox(name: string, checked: boolean) {
		try {
			const box = form.getCheckBox(name);
			if (checked) box.check();
			else box.uncheck();
		} catch {
			// field not found — ignore
		}
	}

	return { setText, setCheckBox, save: () => pdf.save() };
}

export function downloadForm(bytes: Uint8Array, filename: string) {
	downloadBlob(pdfBlob(bytes), filename);
}

/** Prints one filled form per item, as a single PDF. */
export async function printForms<T>(items: T[], fill: (item: T) => Promise<Uint8Array>) {
	const { PDFDocument } = await loadPdfLib();
	const whole = await PDFDocument.create();
	for (const item of items) {
		const filled = await PDFDocument.load(await fill(item));
		const pages = await whole.copyPages(filled, filled.getPageIndices());
		for (const page of pages) whole.addPage(page);
	}
	printPdf(pdfBlob(await whole.save()));
}

/** Downloads one filled form per entry, in a single ZIP. */
export async function downloadFormsZip<T>(
	entries: { data: T; filename: string }[],
	fill: (data: T) => Promise<Uint8Array>,
	zipName: string,
) {
	const files: Record<string, Uint8Array> = {};
	for (const { data, filename } of entries) files[filename] = await fill(data);
	await downloadFilesZip(files, zipName);
}
