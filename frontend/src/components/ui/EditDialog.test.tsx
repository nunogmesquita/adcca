import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { DetailSection } from "./DetailSection";
import { EditDialog } from "./EditDialog";

afterEach(() => {
	cleanup();
});

function show(props: Partial<Parameters<typeof EditDialog>[0]> = {}) {
	const onClose = vi.fn();
	const onSave = vi.fn(async () => true);
	render(
		<EditDialog
			open
			title="Editar dados pessoais"
			dirty={false}
			onSave={onSave}
			onClose={onClose}
			{...props}
		>
			<label>
				NIF
				<input defaultValue="123" />
			</label>
		</EditDialog>,
	);
	return { onClose, onSave };
}

describe("EditDialog", () => {
	it("only shows the record on a read-only page: fields off, Fechar instead of Cancelar and Guardar", () => {
		const onClose = vi.fn();
		render(
			<ReadOnlyProvider readOnly>
				<EditDialog open title="Atleta" dirty onSave={vi.fn(async () => true)} onClose={onClose}>
					<label>
						NIF
						<input defaultValue="123" />
					</label>
				</EditDialog>
			</ReadOnlyProvider>,
		);
		expect(screen.getByLabelText("NIF")).toBeDisabled();
		expect(screen.queryByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
		expect(onClose).toHaveBeenCalled();
	});

	it("puts an extra way out before Cancelar and Guardar", () => {
		show({ footerStart: <a href="/ficha">Ver ficha completa</a> });
		const buttons = screen.getAllByRole("button").map((b) => b.textContent);
		expect(screen.getByRole("link", { name: "Ver ficha completa" })).toBeInTheDocument();
		expect(buttons.slice(-2)).toEqual(["Cancelar", "Guardar"]);
	});

	it("closes at once when nothing changed", () => {
		const { onClose } = show();

		fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(onClose).toHaveBeenCalledOnce();
		expect(screen.queryByText("Descartar alterações?")).toBeNull();
	});

	it("asks before throwing away changes, and can go back to editing", () => {
		const { onClose } = show({ dirty: true });

		fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(screen.getByText("Descartar alterações?")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Continuar a editar" }));

		expect(onClose).not.toHaveBeenCalled();
		expect(screen.queryByText("Descartar alterações?")).toBeNull();
	});

	it("discards when confirmed", () => {
		const { onClose } = show({ dirty: true });

		fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		fireEvent.click(screen.getByRole("button", { name: "Descartar" }));

		expect(onClose).toHaveBeenCalledOnce();
	});

	it("closes after a save that worked", async () => {
		const { onClose, onSave } = show({ dirty: true });

		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
		expect(onSave).toHaveBeenCalledOnce();
	});

	it("stays open and says why when the save fails", async () => {
		const onSave = vi.fn().mockRejectedValue(new Error("Esse email já está em uso."));
		const { onClose } = show({ dirty: true, onSave });

		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Esse email já está em uso.");
		expect(onClose).not.toHaveBeenCalled();
	});

	it("goes back to the form when the question before the save is refused", async () => {
		const beforeSave = vi.fn(async () => false);
		const { onClose, onSave } = show({ dirty: true, beforeSave });

		fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled());
		expect(beforeSave).toHaveBeenCalledOnce();
		expect(onSave).not.toHaveBeenCalled();
		expect(onClose).not.toHaveBeenCalled();
	});
});

describe("DetailSection", () => {
	it("draws the Editar button on the right of the title", () => {
		const onEdit = vi.fn();
		render(
			<DetailSection title="Dados pessoais" onEdit={onEdit}>
				<p>conteúdo</p>
			</DetailSection>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Editar dados pessoais" }));
		expect(onEdit).toHaveBeenCalledOnce();
	});

	it("hides Editar on a read-only page", () => {
		render(
			<ReadOnlyProvider readOnly>
				<DetailSection title="Dados pessoais" onEdit={vi.fn()}>
					<p>conteúdo</p>
				</DetailSection>
			</ReadOnlyProvider>,
		);

		expect(screen.queryByRole("button")).toBeNull();
	});
});
