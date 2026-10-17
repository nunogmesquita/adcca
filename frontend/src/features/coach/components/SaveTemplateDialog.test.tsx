import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SaveTemplateDialog } from "./SaveTemplateDialog";

afterEach(cleanup);

describe("SaveTemplateDialog", () => {
	it("needs a name, then saves it trimmed", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<SaveTemplateDialog onSave={onSave} onClose={vi.fn()} />);
		const save = screen.getByRole("button", { name: "Guardar modelo" });
		expect(save).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome do modelo/), "  Pressão alta ");
		await userEvent.click(save);
		await waitFor(() => expect(onSave).toHaveBeenCalledWith("Pressão alta"));
	});

	it("tells the coach it is shared with the club", () => {
		render(<SaveTemplateDialog onSave={vi.fn()} onClose={vi.fn()} />);
		expect(screen.getByText(/todos os treinadores do clube/)).toBeInTheDocument();
	});

	it("shows why saving failed and stays open", async () => {
		const onSave = vi.fn().mockRejectedValue(new Error("Sem ligação"));
		render(<SaveTemplateDialog onSave={onSave} onClose={vi.fn()} />);
		await userEvent.type(screen.getByLabelText(/Nome do modelo/), "X");
		await userEvent.click(screen.getByRole("button", { name: "Guardar modelo" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar modelo" })).toBeEnabled();
	});
});
