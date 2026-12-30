import { unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openPdfForm, pdfForm } from "./pdfForms";

const files = vi.hoisted(() => ({ downloadBlob: vi.fn(), printPdf: vi.fn() }));
vi.mock("./pdfUtils", async (original) => ({
	...(await original<typeof import("./pdfUtils")>()),
	...files,
}));

/** A form with one text field and one box. */
async function template() {
	const pdf = await PDFDocument.create();
	const page = pdf.addPage();
	pdf.getForm().createTextField("nome").addToPage(page);
	pdf.getForm().createCheckBox("sim").addToPage(page);
	return pdf.save();
}

/** A form of as many pages as the athlete's data says. */
const form = pdfForm("modelo2", async (data: { athleteName: string; pages: number }) => {
	const pdf = await PDFDocument.create();
	for (let i = 0; i < data.pages; i++) pdf.addPage();
	return pdf.save();
});
const RUI = { athleteName: "Rui Sá", pages: 1 };
const EVA = { athleteName: "Eva Reis", pages: 2 };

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

describe("pdfForm", () => {
	it("prints several as one PDF, every page of each", async () => {
		await form.print([RUI, EVA]);
		const [blob] = files.printPdf.mock.calls[0] as [Blob];
		const printed = await PDFDocument.load(await blob.arrayBuffer());
		expect(printed.getPageCount()).toBe(3);
	});

	it("downloads one athlete's as a PDF with their name", async () => {
		await form.download([RUI], "todos.zip");
		const [blob, name] = files.downloadBlob.mock.calls[0] as [Blob, string];
		expect([blob.type, name]).toEqual(["application/pdf", "modelo2_Rui_Sa.pdf"]);
	});

	it("downloads several in one ZIP, a file each", async () => {
		await form.download([RUI, EVA], "todos.zip");
		const [blob, name] = files.downloadBlob.mock.calls[0] as [Blob, string];
		expect([blob.type, name]).toEqual(["application/zip", "todos.zip"]);
		const inside = unzipSync(new Uint8Array(await blob.arrayBuffer()));
		expect(Object.keys(inside)).toEqual(["modelo2_Rui_Sa.pdf", "modelo2_Eva_Reis.pdf"]);
	});
});
