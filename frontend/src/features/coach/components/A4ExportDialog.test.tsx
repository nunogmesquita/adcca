import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { A4ExportDialog, type A4SheetChoice } from "./A4ExportDialog";

const output = vi.hoisted(() => ({
	downloadBlob: vi.fn(),
	printPdf: vi.fn(),
}));
vi.mock("@/utils/pdfUtils", async (original) => ({
	...(await original<typeof import("@/utils/pdfUtils")>()),
	...output,
}));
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
		const week = choice("week", { options: ["diagrams"] });
		render(<A4ExportDialog sheets={[choice("month"), week]} onClose={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "week" }));
		await userEvent.click(screen.getByRole("button", { name: "Descarregar PDF" }));
		await waitFor(() => expect(output.downloadBlob).toHaveBeenCalledWith("pdf", "week.pdf"));
		expect(week.draw).toHaveBeenCalledWith(expect.anything(), { diagrams: true }, undefined);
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

	it("makes the sheet for the week the coach picks, not only the one in view", async () => {
		const week = choice("week", {
			periods: {
				label: "Semana",
				initial: "2026-12-07",
				choices: [
					{ value: "2026-11-30", label: "Semana 14", fileName: "semana-14" },
					{ value: "2026-12-07", label: "Semana 15", fileName: "semana-15" },
				],
			},
		});
		render(<A4ExportDialog sheets={[week]} onClose={vi.fn()} />);
		const select = screen.getByRole("combobox", { name: /Semana/ });
		expect(select).toHaveValue("2026-12-07");
		await userEvent.selectOptions(select, "2026-11-30");
		await userEvent.click(screen.getByRole("button", { name: "Descarregar PDF" }));
		await waitFor(() => expect(output.downloadBlob).toHaveBeenCalledWith("pdf", "semana-14.pdf"));
		expect(week.draw).toHaveBeenCalledWith(expect.anything(), expect.anything(), "2026-11-30");
	});

	it("does not offer sharing", () => {
		render(<A4ExportDialog sheets={[choice("month")]} onClose={vi.fn()} />);
		expect(screen.queryByRole("button", { name: "Partilhar" })).toBeNull();
	});
});
