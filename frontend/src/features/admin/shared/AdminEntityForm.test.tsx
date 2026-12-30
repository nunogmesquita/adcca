import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminEntityForm } from "./AdminEntityForm";

afterEach(cleanup);

function renderForm(props: Partial<ComponentProps<typeof AdminEntityForm>> = {}) {
	const onSubmit = vi.fn();
	const form = (extra: typeof props = {}) => (
		<AdminEntityForm
			title="Novo clube"
			backLabel="Clubes"
			onBack={vi.fn()}
			onSubmit={onSubmit}
			submitLabel="Criar clube"
			{...props}
			{...extra}
		>
			<input aria-label="Nome" />
		</AdminEntityForm>
	);
	const { rerender } = render(form());
	return { onSubmit, update: (extra: typeof props) => rerender(form(extra)) };
}

const submit = () => userEvent.click(screen.getByRole("button", { name: "Criar clube" }));

describe("AdminEntityForm", () => {
	it("says what stops it, and sends nothing until that is right", async () => {
		const { onSubmit, update } = renderForm({ check: () => "Falta o nome." });
		await submit();
		expect(screen.getByRole("alert")).toHaveTextContent("Falta o nome.");
		expect(onSubmit).not.toHaveBeenCalled();

		update({ check: () => null });
		await submit();
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("waits while it is sent, and says why it failed", async () => {
		let fail: (reason: Error) => void = () => {};
		renderForm({ onSubmit: () => new Promise((_, reject) => (fail = reject)) });
		await submit();
		expect(screen.getByRole("button", { name: "A guardar..." })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();

		fail(new Error("Já existe um clube com este nome."));
		expect(await screen.findByText("Já existe um clube com este nome.")).toBeInTheDocument();
		await waitFor(() => expect(screen.getByRole("button", { name: "Criar clube" })).toBeEnabled());
	});

	it("opens the record saved without its files, instead of saving a second one", async () => {
		const open = vi.fn();
		const { onSubmit } = renderForm({ savedWithout: { files: ["Emblema", "Fotografia"], open } });
		expect(screen.getByText(/não foi possível enviar: Emblema, Fotografia/)).toBeInTheDocument();
		expect(screen.getByLabelText("Nome")).toBeDisabled();

		await userEvent.click(screen.getByRole("button", { name: "Abrir registo" }));
		expect(open).toHaveBeenCalledTimes(1);
		expect(onSubmit).not.toHaveBeenCalled();
	});
});
