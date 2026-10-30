import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { Conquista } from "./conquistas";
import { SportChapter } from "./SportChapter";

afterEach(() => {
	cleanup();
});

const LIST: readonly Conquista[] = [
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Distrital de Júniores",
		season: "2024/2025",
		honour: "Campeão distrital",
		ageGroup: "Júniores",
		slug: "juniores-2024-2025",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Distrital de Iniciados",
		season: "2014/2015",
		honour: "Campeão distrital",
		ageGroup: "Iniciados",
	},
	{ sport: "futsal", tier: "final", name: "Final da Taça", season: "2014/2015" },
	{ sport: "chess", tier: "participation", name: "Torneios de desporto escolar" },
];

function renderChapter(sport: Conquista["sport"]) {
	return render(
		<MemoryRouter>
			<SportChapter sport={sport} tone="surface" list={LIST} />
		</MemoryRouter>,
	);
}

describe("SportChapter", () => {
	it("names the sport and sits at its anchor", () => {
		const { container } = renderChapter("futsal");

		expect(screen.getByRole("heading", { level: 2, name: "Futsal" })).toBeInTheDocument();
		expect(container.querySelector("#futsal")).not.toBeNull();
	});

	it("links a title to its page only when it has one", () => {
		renderChapter("futsal");

		expect(screen.getByRole("link", { name: "Campeão Distrital de Júniores" })).toHaveAttribute(
			"href",
			"/modalidades/conquistas/juniores-2024-2025",
		);
		expect(screen.queryByRole("link", { name: "Campeão Distrital de Iniciados" })).toBeNull();
		expect(screen.getByText("Campeão Distrital de Iniciados")).toBeInTheDocument();
	});

	it("leaves out the groups a sport has nothing in", () => {
		renderChapter("chess");

		expect(screen.getByRole("heading", { name: "Presenças" })).toBeInTheDocument();
		expect(screen.queryByRole("heading", { name: "Títulos" })).toBeNull();
		expect(screen.queryByRole("heading", { name: "Finais" })).toBeNull();
	});
});
