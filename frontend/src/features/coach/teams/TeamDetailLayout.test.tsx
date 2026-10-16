import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamDetailLayout } from "./TeamDetailLayout";

const api = vi.hoisted(() => ({ fetchTeamById: vi.fn() }));
vi.mock("@/api/teams", () => api);

const team = {
	id: "t1",
	name: "Iniciados A",
	sport: "Futsal",
	level: "Iniciados",
	coaches: [{ id: "c1", name: "Marta Reis" }],
	athletes: [],
	schedule: [],
	activityId: "a1",
};

function show(path = "/treinador/equipas/t1/plantel") {
	render(
		<MemoryRouter initialEntries={[path]}>
			<Routes>
				<Route path="/treinador/equipas/:teamId" element={<TeamDetailLayout />}>
					<Route path="plantel" element={<p>Conteúdo do plantel</p>} />
					<Route path="equipa-tecnica" element={<p>Conteúdo da equipa técnica</p>} />
				</Route>
			</Routes>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	api.fetchTeamById.mockReset();
});
afterEach(cleanup);

describe("TeamDetailLayout", () => {
	it("shows the team header, the built tabs and the page under them", async () => {
		api.fetchTeamById.mockResolvedValue(team);
		show();
		expect(await screen.findByRole("heading", { name: "Iniciados A" })).toBeInTheDocument();
		expect(screen.getByText("Futsal · Iniciados")).toBeInTheDocument();
		const tabs = screen.getByRole("navigation", { name: "Secções da equipa" });
		expect(tabs).toHaveTextContent("Plantel");
		expect(tabs).toHaveTextContent("Equipa técnica");
		expect(tabs).not.toHaveTextContent("Macrociclo");
		expect(screen.getByText("Conteúdo do plantel")).toBeInTheDocument();
	});

	it("opens the staff tab", async () => {
		api.fetchTeamById.mockResolvedValue(team);
		show("/treinador/equipas/t1/equipa-tecnica");
		expect(await screen.findByText("Conteúdo da equipa técnica")).toBeInTheDocument();
	});

	it("says so when the team can't be loaded", async () => {
		api.fetchTeamById.mockImplementation(() => Promise.reject(new Error("Equipa não encontrada")));
		show();
		expect(await screen.findByText("Equipa não encontrada")).toBeInTheDocument();
	});
});
