import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Drawer } from "./Drawer";

afterEach(() => cleanup());

describe("Drawer", () => {
	it("is a dialog named by its title, with its content and footer", () => {
		render(
			<Drawer open onClose={vi.fn()} title="Plano" closeLabel="Fechar" footer="Só leitura">
				<p>Conteúdo</p>
			</Drawer>,
		);

		expect(screen.getByRole("dialog", { name: "Plano" })).toBeInTheDocument();
		expect(screen.getByText("Conteúdo")).toBeInTheDocument();
		expect(screen.getByText("Só leitura")).toBeInTheDocument();
	});

	it("keeps Tab inside and closes with Escape or its close button", async () => {
		const onClose = vi.fn();
		render(
			<>
				<button type="button">Fora</button>
				<Drawer open onClose={onClose} title="Plano" closeLabel="Fechar">
					<button type="button">Dentro</button>
				</Drawer>
			</>,
		);

		await userEvent.tab();
		await userEvent.tab();
		await userEvent.tab();
		expect(screen.getByRole("button", { name: "Fora", hidden: true })).not.toHaveFocus();
		// The page behind is hidden from screen readers while the dialog is open.
		expect(screen.queryByRole("button", { name: "Fora" })).toBeNull();

		await userEvent.keyboard("{Escape}");
		await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
		expect(onClose).toHaveBeenCalledTimes(2);
	});
});
