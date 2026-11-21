import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ListRow, RowList } from "./ListRow";

afterEach(cleanup);

describe("ListRow", () => {
	it("shows the title, subtitle and right-hand side of an item", () => {
		render(
			<RowList>
				<ListRow title="Novembro 2026" subtitle="Pagar até 30/11/2026" end={<span>30,00 €</span>} />
			</RowList>,
		);
		expect(screen.getByRole("listitem")).toHaveTextContent("Novembro 2026");
		expect(screen.getByText("Pagar até 30/11/2026")).toBeInTheDocument();
		expect(screen.getByText("30,00 €")).toBeInTheDocument();
	});

	it("links the text to the item's page when it has one", () => {
		render(
			<MemoryRouter>
				<RowList variant="plain">
					<ListRow title="Novembro 2026" to="/encarregado/pagamentos/i1" />
				</RowList>
			</MemoryRouter>,
		);
		expect(screen.getByRole("link", { name: "Novembro 2026" })).toHaveAttribute(
			"href",
			"/encarregado/pagamentos/i1",
		);
	});
});
