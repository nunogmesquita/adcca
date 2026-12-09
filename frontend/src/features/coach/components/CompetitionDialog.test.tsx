import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompetitionDialog } from "./CompetitionDialog";

afterEach(cleanup);

describe("CompetitionDialog", () => {
	it("adds a league phase with its link and place", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<CompetitionDialog entry={null} onSave={onSave} onClose={vi.fn()} />);

		await userEvent.type(screen.getByRole("textbox", { name: /Nome da competição/ }), "Distrital");
		await userEvent.type(screen.getByRole("textbox", { name: /Fase/ }), "Fase de Campeão");
		await userEvent.type(screen.getByRole("textbox", { name: /Link/ }), "https://fpf.pt/x");
		await userEvent.type(screen.getByRole("textbox", { name: /Posição/ }), "3");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				name: "Distrital",
				phase: "Fase de Campeão",
				kind: "LEAGUE",
				resultsUrl: "https://fpf.pt/x",
				position: 3,
			}),
		);
	});

	it("asks no position of a cup", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<CompetitionDialog entry={null} onSave={onSave} onClose={vi.fn()} />);

		await userEvent.selectOptions(screen.getByRole("combobox", { name: /Tipo/ }), "CUP");
		expect(screen.queryByRole("textbox", { name: /Posição/ })).toBeNull();
		await userEvent.type(screen.getByRole("textbox", { name: /Nome da competição/ }), "Taça");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ kind: "CUP", position: null })),
		);
	});

	it("refuses a link that is not https", async () => {
		const onSave = vi.fn();
		render(<CompetitionDialog entry={null} onSave={onSave} onClose={vi.fn()} />);

		await userEvent.type(screen.getByRole("textbox", { name: /Nome da competição/ }), "Liga");
		await userEvent.type(screen.getByRole("textbox", { name: /Link/ }), "http://x");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(
			(await screen.findAllByText("O link tem de começar por https://")).length,
		).toBeGreaterThan(0);
		expect(onSave).not.toHaveBeenCalled();
	});
});
