import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { CheckList } from "./CheckList";
import { NextStep } from "./NextStep";

afterEach(() => {
	cleanup();
});

describe("NextStep", () => {
	it("shows the message, the status and the page's actions, main action first", () => {
		render(
			<MemoryRouter>
				<NextStep
					title="Inscreve o teu filho"
					description="As vagas são limitadas."
					status={{ label: "Inscrições abertas", tone: "open" }}
					actions={[
						{ label: "Inscrever", to: "/inscricoes/colonias" },
						{ label: "Ver horários", to: "/horarios" },
					]}
				/>
			</MemoryRouter>,
		);

		expect(screen.getByRole("heading", { name: "Inscreve o teu filho" })).toBeInTheDocument();
		expect(screen.getByText("Inscrições abertas")).toBeInTheDocument();
		const links = screen.getAllByRole("link");
		expect(links.map((l) => l.getAttribute("href"))).toEqual(["/inscricoes/colonias", "/horarios"]);
	});

	it("can show a message without actions", () => {
		render(<NextStep title="Inscrições fechadas" actions={[]} />);

		expect(screen.queryByRole("link")).toBeNull();
	});
});

describe("CheckList", () => {
	it("lists each item", () => {
		render(<CheckList items={["Balneários", "Campo de futsal"]} columns={2} />);

		const items = screen.getAllByRole("listitem");
		expect(items).toHaveLength(2);
		expect(items[0]).toHaveTextContent("Balneários");
		expect(items[1]).toHaveTextContent("Campo de futsal");
	});
});
