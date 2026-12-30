import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormDialog, type FormDialogProps } from "./FormDialog";

afterEach(cleanup);

function show(props: Partial<FormDialogProps> = {}) {
	const onSubmit = vi.fn(async () => undefined);
	const onClose = vi.fn();
	render(
		<FormDialog title="Novo bloco" onSubmit={onSubmit} onClose={onClose} {...props}>
			<label>
				Nome
				<input defaultValue="Contenção" />
			</label>
		</FormDialog>,
	);
	return { onSubmit, onClose };
}

const send = (name = "Guardar") => userEvent.click(screen.getByRole("button", { name }));

describe("FormDialog", () => {
	it("sends the form and leaves closing to the page", async () => {
		const { onSubmit, onClose } = show({ submitLabel: "Criar bloco" });
		await send("Criar bloco");
		expect(onSubmit).toHaveBeenCalledOnce();
		expect(onClose).not.toHaveBeenCalled();
	});

	it("says what is wrong instead of sending", async () => {
		const { onSubmit } = show({ check: () => "Falta a data." });
		await send();
		expect(screen.getByRole("alert")).toHaveTextContent("Falta a data.");
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("shows the server's reason, and can be sent again", async () => {
		show({ onSubmit: vi.fn().mockRejectedValue(new Error("Este bloco sobrepõe-se a outro.")) });
		await send();
		expect(await screen.findByRole("alert")).toHaveTextContent("Este bloco sobrepõe-se a outro.");
		expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
	});

	it("keeps a bug's English message from the user", async () => {
		show({ onSubmit: vi.fn().mockRejectedValue(new TypeError("x is undefined")) });
		await send();
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível concluir o pedido. Tente novamente.",
		);
	});

	it("can't be closed or sent twice while it is being sent", async () => {
		let done = () => {};
		const onSubmit = vi.fn(() => new Promise<void>((resolve) => (done = resolve)));
		const { onClose } = show({ onSubmit });
		await send();

		expect(screen.getByRole("button", { name: "A guardar..." })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
		await userEvent.keyboard("{Escape}");
		expect(onClose).not.toHaveBeenCalled();

		done();
		await waitFor(() => expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled());
		expect(onSubmit).toHaveBeenCalledOnce();
	});

	it("closes with Cancelar and with Esc", async () => {
		const { onClose } = show();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		await userEvent.keyboard("{Escape}");
		expect(onClose).toHaveBeenCalledTimes(2);
	});

	it("lets a button of its own act, and says why that failed", async () => {
		const remove = vi.fn().mockRejectedValue(new Error("Este bloco já tem unidades de treino."));
		const { onSubmit } = show({
			footerStart: (run) => (
				<button type="button" onClick={() => run(remove)}>
					Eliminar
				</button>
			),
		});
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Este bloco já tem unidades de treino.",
		);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("only shows the form when it is read-only", () => {
		show({ readOnly: true });
		expect(screen.getByLabelText("Nome")).toBeDisabled();
		expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
	});

	it("does not send the form it was opened from", async () => {
		const outer = vi.fn((event: React.FormEvent) => event.preventDefault());
		const inner = vi.fn();
		render(
			<form onSubmit={outer}>
				<FormDialog title="Novo clube" onSubmit={inner} onClose={vi.fn()}>
					<p>Campos</p>
				</FormDialog>
			</form>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(inner).toHaveBeenCalledOnce();
		expect(outer).not.toHaveBeenCalled();
	});
});
