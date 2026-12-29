import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AthleteListItem } from "@/api/athletes";
import { BulkPdfDialog } from "./BulkPdfDialog";

const api = vi.hoisted(() => ({ fetchAthleteById: vi.fn() }));
vi.mock("@/api/athletes", () => api);

const ANA = { id: "1", name: "Ana", futsalLevel: "Petizes" } as AthleteListItem;
const BRUNO = { id: "2", name: "Bruno", futsalLevel: "Infantis" } as AthleteListItem;
const form = { fill: vi.fn(), fileName: vi.fn(), print: vi.fn(), download: vi.fn() };

function open() {
	const onClose = vi.fn();
	render(
		<BulkPdfDialog
			title="Modelo 2"
			subtitle="Escolha"
			athletes={[ANA, BRUNO]}
			form={form}
			dataOf={(row, athlete) => `${athlete.name} ${row.futsalLevel}`}
			zipName="todos.zip"
			groups={[
				{ key: "p", label: "Petizes (1)", items: [ANA], zipName: "petizes.zip" },
				{ key: "t", label: "Todos (2)", items: [ANA, BRUNO], zipName: "sec.zip" },
			]}
			onClose={onClose}
		/>,
	);
	return onClose;
}

const button = (name: string) => screen.getByRole("button", { name });
const section = (label: string) =>
	within(screen.getByText(label).closest("div")?.parentElement as HTMLElement);
const tickAll = () => userEvent.click(screen.getByRole("checkbox", { name: /Selecionar todos/ }));

beforeEach(() => {
	api.fetchAthleteById.mockImplementation(async (id: string) => ({
		name: id === "1" ? "Ana Silva" : "Bruno Reis",
	}));
	form.print.mockResolvedValue(undefined);
	form.download.mockResolvedValue(undefined);
});

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

describe("BulkPdfDialog", () => {
	it("prints the form of everyone ticked, from their row and record, and closes", async () => {
		const onClose = open();
		await userEvent.click(button("Imprimir seleção"));
		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(form.print).toHaveBeenCalledWith(["Ana Silva Petizes", "Bruno Reis Infantis"]);
	});

	it("downloads a ZIP of several, and says PDF when only one is ticked", async () => {
		open();
		await userEvent.click(screen.getAllByRole("checkbox", { name: "Bruno" })[0] as HTMLElement);
		await userEvent.click(button("PDF seleção"));
		await waitFor(() =>
			expect(form.download).toHaveBeenCalledWith(["Ana Silva Petizes"], "todos.zip"),
		);
	});

	it("prints and downloads a section, whatever is ticked", async () => {
		open();
		await tickAll();
		await userEvent.click(section("Petizes (1)").getByRole("button", { name: "Imprimir" }));
		await waitFor(() => expect(form.print).toHaveBeenCalledWith(["Ana Silva Petizes"]));
		expect(section("Petizes (1)").getByRole("button", { name: "PDF" })).toBeInTheDocument();
		await userEvent.click(section("Todos (2)").getByRole("button", { name: "ZIP" }));
		await waitFor(() => expect(form.download).toHaveBeenCalledWith(expect.any(Array), "sec.zip"));
	});

	it("does nothing with nobody ticked", async () => {
		open();
		await tickAll();
		expect(button("Imprimir seleção")).toBeDisabled();
		expect(button("PDF seleção")).toBeDisabled();
	});

	it("counts the athletes while it works, and can't be closed meanwhile", async () => {
		let finish = (_: { name: string }) => {};
		api.fetchAthleteById.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = resolve;
				}),
		);
		const onClose = open();
		await userEvent.click(button("Imprimir seleção"));
		expect(await screen.findByText(/A processar/)).toBeInTheDocument();
		expect(button("Fechar")).toBeDisabled();
		finish({ name: "Ana Silva" });
		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(screen.queryByText(/A processar/)).toBeNull();
	});

	it("closes on Fechar", async () => {
		const onClose = open();
		await userEvent.click(button("Fechar"));
		expect(onClose).toHaveBeenCalled();
	});
});
