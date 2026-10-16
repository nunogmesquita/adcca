import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PeriodNoteField } from "./PeriodNoteField";

afterEach(cleanup);

describe("PeriodNoteField", () => {
	it("names the period and only offers to save a change", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<PeriodNoteField period="Semana 42" value="Finalização" onSave={onSave} />);
		expect(screen.getByText(/Objetivos · Semana 42/)).toBeInTheDocument();
		const save = screen.getByRole("button", { name: "Guardar objetivos" });
		expect(save).toBeDisabled();

		await userEvent.type(screen.getByRole("textbox"), " e passe");
		await userEvent.click(save);
		expect(onSave).toHaveBeenCalledWith("Finalização e passe");
		expect(await screen.findByText("Objetivos guardados")).toBeInTheDocument();
	});

	it("saves an emptied note as empty, which removes it", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<PeriodNoteField period="Outubro" value="Algo" onSave={onSave} />);
		await userEvent.clear(screen.getByRole("textbox"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar objetivos" }));
		expect(onSave).toHaveBeenCalledWith("");
	});

	it("shows why saving failed and keeps what was typed", async () => {
		render(
			<PeriodNoteField
				period="Outubro"
				value=""
				onSave={vi.fn().mockRejectedValue(new Error("Sem permissão"))}
			/>,
		);
		await userEvent.type(screen.getByRole("textbox"), "Algo");
		await userEvent.click(screen.getByRole("button", { name: "Guardar objetivos" }));
		await waitFor(() => expect(screen.getByText("Sem permissão")).toBeInTheDocument());
		expect(screen.getByRole("textbox")).toHaveValue("Algo");
	});

	it("follows the value when another period is shown", () => {
		const { rerender } = render(<PeriodNoteField period="Semana 42" value="A" onSave={vi.fn()} />);
		rerender(<PeriodNoteField period="Semana 43" value="B" onSave={vi.fn()} />);
		expect(screen.getByRole("textbox")).toHaveValue("B");
	});
});
