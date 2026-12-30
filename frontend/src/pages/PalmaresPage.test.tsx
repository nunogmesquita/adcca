import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PalmaresPage, PalmaresRedirect } from "./PalmaresPage";

afterEach(cleanup);

function renderAt(entry: string) {
	return render(
		<MemoryRouter initialEntries={[entry]}>
			<Routes>
				<Route path="/modalidades/palmares" element={<PalmaresPage />} />
				<Route path="/modalidades/conquistas/*" element={<PalmaresRedirect />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("PalmaresPage", () => {
	it("leads with the sport with the most titles, one tab per sport with results", () => {
		renderAt("/modalidades/palmares");

		const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
		expect(tabs).toEqual(["Futsal21", "Voleibol4", "Xadrez2"]);
		expect(screen.getByRole("tab", { name: /Futsal/ })).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("heading", { level: 1, name: "Palmarés" })).toBeInTheDocument();
	});

	it("shows a row per result, newest first, with no enrolment banner", () => {
		renderAt("/modalidades/palmares");

		const rows = screen.getAllByRole("button", { expanded: false });
		expect(rows[0]).toHaveTextContent("2025/2026");
		expect(screen.queryByText(/Inscreva/)).toBeNull();
	});

	it("holds a placeholder where a team's photo is still missing", () => {
		renderAt("/modalidades/palmares");

		expect(screen.getAllByTestId("palmares-placeholder")).toHaveLength(6);
	});

	it("lists the titles apart from the finals and podiums, with the cup and its count", () => {
		renderAt("/modalidades/palmares");

		const titles = screen.getByRole("list", { name: "Títulos" });
		expect(within(titles).getAllByRole("listitem")).toHaveLength(9);
		const others = screen.getByRole("region", { name: "Finais e pódios" });
		expect(within(others).getAllByRole("listitem")).toHaveLength(12);
		expect(screen.getByRole("img", { name: "A taça da ADCCA" })).toBeInTheDocument();
		expect(screen.getByText("títulos de Futsal")).toBeInTheDocument();
	});

	it("leaves the cup out for a sport with no titles", () => {
		renderAt("/modalidades/palmares#chess");

		expect(screen.queryByRole("img", { name: "A taça da ADCCA" })).toBeNull();
		expect(screen.queryByRole("list", { name: "Títulos" })).toBeNull();
		expect(screen.getByRole("heading", { name: "Outros resultados" })).toBeInTheDocument();
	});

	it("opens a row in place", () => {
		renderAt("/modalidades/palmares");
		const row = screen.getAllByRole("button", { expanded: false })[0]!;

		fireEvent.click(row);

		expect(row).toHaveAttribute("aria-expanded", "true");
	});

	it("switches sport on click", () => {
		renderAt("/modalidades/palmares");

		fireEvent.click(screen.getByRole("tab", { name: /Xadrez/ }));

		expect(screen.getByText("Torneios de desporto escolar")).toBeInTheDocument();
		expect(screen.queryByText("2024/2025")).toBeNull();
	});

	it("opens the sport named in the address", () => {
		renderAt("/modalidades/palmares#volleyball");

		expect(screen.getByRole("tab", { name: /Voleibol/ })).toHaveAttribute("aria-selected", "true");
	});

	it("sends the old address, with its sport, to the new page", () => {
		renderAt("/modalidades/conquistas#chess");

		expect(screen.getByRole("tab", { name: /Xadrez/ })).toHaveAttribute("aria-selected", "true");
	});

	it("sends the old title pages to the new page", () => {
		renderAt("/modalidades/conquistas/juniores-2024");

		expect(screen.getByRole("heading", { level: 1, name: "Palmarés" })).toBeInTheDocument();
	});
});
