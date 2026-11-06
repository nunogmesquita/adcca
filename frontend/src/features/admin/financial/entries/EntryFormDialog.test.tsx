import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FinancialCategory } from "@/api/financial";
import { EntryFormDialog } from "./EntryFormDialog";

afterEach(cleanup);

const cost: FinancialCategory = {
	id: "c1",
	name: "Material",
	type: "COST",
	systemKey: null,
	allowsManualEntries: true,
	createdAt: null,
};

describe("EntryFormDialog", () => {
	it("hands the invoice files picked while creating over with the entry", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<EntryFormDialog open onClose={vi.fn()} onSave={onSave} categories={[cost]} />);
		const fatura = new File(["x"], "fatura.pdf", { type: "application/pdf" });

		await userEvent.type(screen.getByLabelText("Descrição"), "Bolas");
		fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: "25" } });
		await userEvent.upload(screen.getByLabelText("Anexar fatura"), fatura);
		expect(screen.getByText("fatura.pdf")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0][1]).toEqual([fatura]);
	});

	it("saves without any file", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<EntryFormDialog open onClose={vi.fn()} onSave={onSave} categories={[cost]} />);

		await userEvent.type(screen.getByLabelText("Descrição"), "Bolas");
		fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: "25" } });
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0][1]).toEqual([]);
	});
});
