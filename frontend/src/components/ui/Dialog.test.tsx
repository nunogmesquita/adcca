import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogFooter } from "./Dialog";

afterEach(() => cleanup());

describe("Dialog", () => {
	it("shows its title, description and content while open", () => {
		// When
		render(
			<Dialog open onClose={vi.fn()} title="Eliminar atleta" description="Não pode ser desfeito">
				<p>corpo</p>
				<DialogFooter>
					<button type="button">Cancelar</button>
				</DialogFooter>
			</Dialog>,
		);

		// Then
		const dialog = screen.getByRole("dialog", { name: "Eliminar atleta" });
		expect(dialog).toHaveTextContent("Não pode ser desfeito");
		expect(dialog).toHaveTextContent("corpo");
		expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
	});

	it("scrolls inside itself rather than growing past the screen", () => {
		// When
		render(
			<Dialog open onClose={vi.fn()} title="Longo">
				<p>corpo</p>
			</Dialog>,
		);

		// Then
		expect(screen.getByRole("dialog")).toHaveClass("overflow-y-auto");
	});

	it("closes on Escape", async () => {
		// Given
		const user = userEvent.setup();
		const onClose = vi.fn();
		render(
			<Dialog open onClose={onClose} title="Fechar">
				<p>corpo</p>
			</Dialog>,
		);

		// When
		await user.keyboard("{Escape}");

		// Then
		expect(onClose).toHaveBeenCalled();
	});

	it.each(["default", "branded"] as const)(
		"dims a dialog open behind it: %s overlay shares the content's layer",
		(variant) => {
			render(
				<Dialog open onClose={vi.fn()} title="Confirmar" variant={variant}>
					Texto
				</Dialog>,
			);

			const overlay = document.querySelector(".fixed.inset-0");

			expect(overlay).toHaveClass("z-50");
		},
	);
});
