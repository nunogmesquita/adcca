import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WarmupBlockDialog } from "./WarmupBlockDialog";

afterEach(cleanup);

describe("WarmupBlockDialog", () => {
	it("saves a new block on the chosen track", async () => {
		const onSave = vi.fn();
		render(<WarmupBlockDialog block={null} track="field" onSave={onSave} onClose={vi.fn()} />);
		await userEvent.click(screen.getByRole("radio", { name: "Guarda-redes" }));
		await userEvent.type(screen.getByLabelText(/Nome do bloco/), "Figuras");
		await userEvent.click(screen.getByRole("button", { name: "Guardar bloco" }));
		expect(onSave).toHaveBeenCalledWith("goalkeeper", {
			title: "Figuras",
			text: null,
			minutes: 5,
			sourceExerciseId: null,
			joined: false,
		});
	});

	it("offers moving and deleting an existing block", async () => {
		const onMove = vi.fn();
		const onDelete = vi.fn();
		render(
			<WarmupBlockDialog
				block={{ title: "Ativar", text: null, minutes: 4, sourceExerciseId: null, joined: true }}
				track="field"
				onSave={vi.fn()}
				onMove={onMove}
				onDelete={onDelete}
				onClose={vi.fn()}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Mover para baixo" }));
		expect(onMove).toHaveBeenCalledWith(1);
		await userEvent.click(screen.getByRole("button", { name: "Eliminar bloco" }));
		expect(onDelete).toHaveBeenCalled();
	});
});
