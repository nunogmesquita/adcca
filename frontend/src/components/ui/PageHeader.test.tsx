import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageHeader } from "./PageHeader";

describe("PageHeader", () => {
	it("shows the title as the page heading, with subtitle, aside and actions", () => {
		// When
		render(
			<PageHeader
				title="Atletas"
				subtitle="Lista de todos os atletas"
				titleAside={<span>2026/2027</span>}
				actions={<button type="button">Novo atleta</button>}
			/>,
		);

		// Then
		expect(screen.getByRole("heading", { level: 1, name: "Atletas" })).toBeInTheDocument();
		expect(screen.getByText("Lista de todos os atletas")).toBeInTheDocument();
		expect(screen.getByText("2026/2027")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Novo atleta" })).toBeInTheDocument();
	});

	it("leaves out the actions row when there are none", () => {
		// When
		const { container } = render(<PageHeader title="Dashboard" />);

		// Then: only the title block
		expect(container.querySelector("header")?.children).toHaveLength(1);
	});
});
