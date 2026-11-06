import { cleanup, render, screen } from "@testing-library/react";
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
});
