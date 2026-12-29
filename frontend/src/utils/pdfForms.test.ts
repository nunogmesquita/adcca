import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadForm, downloadFormsZip, openPdfForm, printForms } from "./pdfForms";

const files = vi.hoisted(() => ({ downloadBlob: vi.fn(), printPdf: vi.fn() }));
vi.mock("./pdfUtils", () => files);

/** A form with one text field and one box. */
async function template() {
	const pdf = await PDFDocument.create();
	const page = pdf.addPage();
	pdf.getForm().createTextField("nome").addToPage(page);
	pdf.getForm().createCheckBox("sim").addToPage(page);
	return pdf.save();
}

const pages = async (count: number) => {
	const pdf = await PDFDocument.create();
	for (let i = 0; i < count; i++) pdf.addPage();
	return pdf.save();
};

beforeEach(async () => {
	const bytes = await template();
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ arrayBuffer: async () => bytes }));
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

describe("openPdfForm", () => {
	it("fills the fields the file has and skips the ones it doesn't", async () => {
		const { setText, setCheckBox, save } = await openPdfForm("/docs/form.pdf");
		setText("nome", "Rui Costa");
		setText("morada", "Rua A");
		setCheckBox("sim", true);
		setCheckBox("nao", true);

		const form = (await PDFDocument.load(await save())).getForm();
		expect(form.getTextField("nome").getText()).toBe("Rui Costa");
		expect(form.getCheckBox("sim").isChecked()).toBe(true);
	});
});

describe("filled forms", () => {
	it("downloads one as a PDF", () => {
		downloadForm(new Uint8Array([1, 2]), "rui.pdf");
		const [blob, name] = files.downloadBlob.mock.calls[0] as [Blob, string];
		expect([blob.type, blob.size, name]).toEqual(["application/pdf", 2, "rui.pdf"]);
	});

	it("prints several as one PDF, every page of each", async () => {
		await printForms([1, 2], pages);
		const [blob] = files.printPdf.mock.calls[0] as [Blob];
		const printed = await PDFDocument.load(await blob.arrayBuffer());
		expect(printed.getPageCount()).toBe(3);
	});

	it("downloads several in one ZIP", async () => {
		await downloadFormsZip(
			[
				{ data: 1, filename: "um.pdf" },
				{ data: 2, filename: "dois.pdf" },
			],
			pages,
			"todos.zip",
		);
		const [blob, name] = files.downloadBlob.mock.calls[0] as [Blob, string];
		expect([blob.type, name]).toEqual(["application/zip", "todos.zip"]);
	});
});
