import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { A4ExportDialog, type A4SheetChoice } from "./A4ExportDialog";

const output = vi.hoisted(() => ({
	downloadPdf: vi.fn(),
	printPdf: vi.fn(),
	sharePdf: vi.fn(),
	canShareFiles: vi.fn(() => false),
}));
vi.mock("../print/a4Output", () => output);
vi.mock("../print/a4Assets", () => ({ a4Assets: vi.fn().mockResolvedValue({}) }));
vi.mock("../print/pdfSheet", () => ({
	pdfSheet: vi.fn().mockResolvedValue({ blob: () => "pdf" }),
}));

afterEach(cleanup);

const choice = (id: string, over: Partial<A4SheetChoice> = {}): A4SheetChoice => ({
	id,
	label: id,
	hint: "",
	landscape: false,
	fileName: id,
	options: [],
	draw: vi.fn(),
	...over,
});

describe("A4ExportDialog", () => {
	beforeEach(() => vi.clearAllMocks());

	it("draws the chosen sheet with the options, and downloads it", async () => {
		const week = choice("week", { options: ["handFill", "internalNotes"] });
		render(<A4ExportDialog sheets={[choice("month"), week]} onClose={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "week" }));
		await userEvent.click(screen.getByRole("button", { name: "Descarregar PDF" }));
		await waitFor(() => expect(output.downloadPdf).toHaveBeenCalledWith("pdf", "week.pdf"));
		expect(week.draw).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ handFill: true, internalNotes: false }),
		);
	});

	it("prints the same PDF", async () => {
		render(<A4ExportDialog sheets={[choice("month")]} onClose={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Imprimir" }));
		await waitFor(() => expect(output.printPdf).toHaveBeenCalledWith("pdf"));
	});

	it("says so when the sheet can't be made", async () => {
		const broken = choice("month", { draw: () => Promise.reject(new Error("Sem dados")) });
		render(<A4ExportDialog sheets={[broken]} onClose={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Descarregar PDF" }));
		expect(await screen.findByText("Sem dados")).toBeTruthy();
	});

	it("offers sharing only where the device can", () => {
		output.canShareFiles.mockReturnValue(true);
		render(<A4ExportDialog sheets={[choice("month")]} onClose={vi.fn()} />);
		expect(screen.getByRole("button", { name: "Partilhar" })).toBeTruthy();
	});
});
