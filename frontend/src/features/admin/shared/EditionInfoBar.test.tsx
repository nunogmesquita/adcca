import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditionInfoBar } from "./EditionInfoBar";

afterEach(cleanup);

describe("EditionInfoBar", () => {
	it("shows the edition's dates day first, as everywhere else in the admin", () => {
		render(
			<EditionInfoBar
				name="Colónias de Férias - Verão 2026"
				startDate="2026-07-14"
				endDate="2026-07-25"
				capacityLabel="3 de 25 vagas ocupadas"
				isOpen={false}
				openLabel="Abertas"
				closedLabel="Fechadas"
				toggleLabel="Abrir inscrições"
				editLabel="Editar edição"
				onToggleOpen={vi.fn()}
				onEdit={vi.fn()}
			/>,
		);
		expect(screen.getByText("14/07/2026 — 25/07/2026")).toBeInTheDocument();
		expect(screen.getByText("3 de 25 vagas ocupadas")).toBeInTheDocument();
	});

	it("opens the edition from anywhere on the bar; open/close and delete don't", async () => {
		const onEdit = vi.fn();
		const onToggleOpen = vi.fn();
		const onDelete = vi.fn();
		render(
			<EditionInfoBar
				name="Natal 2026"
				startDate="2026-12-21"
				endDate="2026-12-23"
				isOpen
				openLabel="Aberta"
				closedLabel="Fechada"
				toggleLabel="Fechar"
				editLabel="Editar edição"
				onToggleOpen={onToggleOpen}
				onEdit={onEdit}
				deleteLabel="Eliminar"
				onDelete={onDelete}
			/>,
		);

		await userEvent.click(screen.getByText("Natal 2026"));
		expect(onEdit).toHaveBeenCalledTimes(1);

		await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(onToggleOpen).toHaveBeenCalledTimes(1);
		expect(onDelete).toHaveBeenCalledTimes(1);
		expect(onEdit).toHaveBeenCalledTimes(1);
	});
});
