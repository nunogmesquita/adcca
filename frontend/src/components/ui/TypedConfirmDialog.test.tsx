import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TypedConfirmDialog } from "./TypedConfirmDialog";

afterEach(cleanup);

describe("TypedConfirmDialog", () => {
	it("unlocks the action only once the name is typed", async () => {
		const onConfirm = vi.fn();
		render(
			<TypedConfirmDialog
				title="Eliminar"
				confirmText="Rita Silva"
				confirmLabel="Eliminar definitivamente"
				onConfirm={onConfirm}
				onCancel={vi.fn()}
			>
				<p>Irreversível.</p>
			</TypedConfirmDialog>,
		);

		const button = screen.getByRole("button", { name: "Eliminar definitivamente" });
		expect(button).toBeDisabled();
		await userEvent.type(screen.getByRole("textbox"), "Rita");
		expect(button).toBeDisabled();
		await userEvent.type(screen.getByRole("textbox"), " Silva");
		await userEvent.click(button);
		expect(onConfirm).toHaveBeenCalled();
	});

	it("stays open and says why when it fails", async () => {
		const onConfirm = vi.fn().mockRejectedValue(new Error("Tem faturas por pagar"));
		render(
			<TypedConfirmDialog
				title="Eliminar"
				confirmText="Rita"
				confirmLabel="Eliminar definitivamente"
				onConfirm={onConfirm}
				onCancel={vi.fn()}
			>
				<p>Irreversível.</p>
			</TypedConfirmDialog>,
		);

		await userEvent.type(screen.getByRole("textbox"), "Rita{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent("Tem faturas por pagar");
		expect(onConfirm).toHaveBeenCalledOnce();
	});
});
