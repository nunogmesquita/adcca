import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Injury } from "@/api/coachPhysical";
import { InjuryDialog } from "./InjuryDialog";

afterEach(cleanup);

const injury: Injury = {
	id: "i1",
	startedOn: "2026-10-10",
	endedOn: null,
	description: "Entorse",
	expectedReturn: null,
	notes: null,
	open: true,
};

describe("InjuryDialog", () => {
	it("registers a new injury without asking for an end date", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<InjuryDialog injury={null} onSave={onSave} onClose={vi.fn()} />);
		expect(screen.queryByLabelText("Fim")).not.toBeInTheDocument();
		await userEvent.type(screen.getByLabelText("O que aconteceu"), "Joelho");
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				startedOn: null,
				endedOn: null,
				description: "Joelho",
				expectedReturn: null,
				notes: null,
			}),
		);
	});

	it("edits an existing injury, keeping its dates", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<InjuryDialog injury={injury} onSave={onSave} onClose={vi.fn()} />);
		expect(screen.getByLabelText("O que aconteceu")).toHaveValue("Entorse");
		expect(screen.getByLabelText("Início")).toHaveValue("2026-10-10");
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({ startedOn: "2026-10-10", description: "Entorse" }),
			),
		);
	});

	it("will not save an injury that ends before it started", async () => {
		render(<InjuryDialog injury={injury} onSave={vi.fn()} onClose={vi.fn()} />);
		const ended = screen.getByLabelText("Fim");
		await userEvent.type(ended, "2026-10-01");
		expect(screen.getByRole("button", { name: "Guardar lesão" })).toBeDisabled();
	});

	it("shows why it could not be saved", async () => {
		const onSave = vi.fn().mockRejectedValue(new Error("O atleta já tem uma lesão em aberto."));
		render(<InjuryDialog injury={null} onSave={onSave} onClose={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		expect(await screen.findByText("O atleta já tem uma lesão em aberto.")).toBeInTheDocument();
	});
});
