import { downloadFilesZip } from "./documentDownload";
import { downloadBlob, printPdf, safeName } from "./pdfUtils";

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

/** What the pages do with one of the forms, given the data of the athletes to fill it for. */
export interface PdfForm<T> {
	readonly fill: (data: T) => Promise<Uint8Array>;
	readonly fileName: (data: T) => string;
	/** Prints one form per athlete, as a single PDF. */
	readonly print: (athletes: readonly T[]) => Promise<void>;
	/** Downloads the form of one athlete, or a ZIP with each when there are several. */
	readonly download: (athletes: readonly T[], zipName?: string) => Promise<void>;
}

/** The form whose files are called "[prefix]_Rui_Costa.pdf" and that [fill] fills in. */
export function pdfForm<T extends { athleteName: string }>(
	prefix: string,
	fill: (data: T) => Promise<Uint8Array>,
): PdfForm<T> {
	const fileName = (data: T) => `${prefix}_${safeName(data.athleteName)}.pdf`;
	return {
		fill,
		fileName,
		async print(athletes) {
			const { PDFDocument } = await loadPdfLib();
			const whole = await PDFDocument.create();
			for (const data of athletes) {
				const filled = await PDFDocument.load(await fill(data));
				const pages = await whole.copyPages(filled, filled.getPageIndices());
				for (const page of pages) whole.addPage(page);
			}
			printPdf(pdfBlob(await whole.save()));
		},
		async download(athletes, zipName = `${prefix}.zip`) {
			const [first, ...others] = athletes;
			if (first && others.length === 0) {
				downloadBlob(pdfBlob(await fill(first)), fileName(first));
				return;
			}
			const files: Record<string, Uint8Array> = {};
			for (const data of athletes) files[fileName(data)] = await fill(data);
			await downloadFilesZip(files, zipName);
		},
	};
}
