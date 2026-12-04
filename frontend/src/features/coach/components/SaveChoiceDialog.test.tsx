import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SaveChoiceDialog } from "./SaveChoiceDialog";

afterEach(cleanup);

describe("SaveChoiceDialog", () => {
	it.each([
		["Só nesta UT", "THIS_ONLY"],
		["Atualizar na biblioteca", "UPDATE_LIBRARY"],
		["Guardar como novo", "SAVE_AS_NEW"],
	])("offers %s", async (label, choice) => {
		const onChoose = vi.fn();
		render(<SaveChoiceDialog busy={false} error={null} onChoose={onChoose} onCancel={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: new RegExp(label) }));
		expect(onChoose).toHaveBeenCalledWith(choice);
	});

	it("explains each choice", () => {
		render(<SaveChoiceDialog busy={false} error={null} onChoose={vi.fn()} onCancel={vi.fn()} />);
		expect(screen.getByText("A biblioteca fica como está.")).toBeInTheDocument();
		expect(screen.getByText("Todos passam a ver a alteração.")).toBeInTheDocument();
	});

	it("blocks the choices while saving and shows an error", () => {
		render(<SaveChoiceDialog busy error="Sem ligação" onChoose={vi.fn()} onCancel={vi.fn()} />);
		expect(screen.getByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Só nesta UT/ })).toBeDisabled();
	});
});
