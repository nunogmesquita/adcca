import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PhysicalPage } from "./PhysicalPage";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({ fetchPhysicalOverview: vi.fn(), fetchAssessments: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

function show() {
	render(
		<MemoryRouter>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
			>
				<PhysicalPage />
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	api.fetchPhysicalOverview.mockReset();
	api.fetchAssessments.mockReset();
	api.fetchAssessments.mockResolvedValue([]);
});
afterEach(cleanup);

describe("PhysicalPage", () => {
	it("shows the squad with who may be monitored and the testing sessions", async () => {
		api.fetchPhysicalOverview.mockResolvedValue([
			{
				athleteId: "a1",
				name: "Ana Reis",
				jerseyNumber: 7,
				consent: true,
				injury: null,
				weekLoad: 1840,
				weekChangePercent: 8,
			},
			{
				athleteId: "a2",
				name: "Rui Faria",
				jerseyNumber: 9,
				consent: false,
				injury: null,
				weekLoad: null,
				weekChangePercent: null,
			},
		]);
		api.fetchAssessments.mockResolvedValue([
			{ id: "s1", assessedOn: "2026-10-10", title: "Início de época", athletes: 1, values: 3 },
		]);
		show();
		expect(await screen.findByText("Ana Reis")).toBeInTheDocument();
		expect(screen.getByText(/UA esta semana/)).toBeInTheDocument();
		expect(screen.getByText("Sem autorização")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver relatório: Ana Reis" })).toHaveAttribute(
			"href",
			"/treinador/atletas/a1/fisico",
		);
		expect(screen.getByText("Início de época")).toBeInTheDocument();
		expect(api.fetchPhysicalOverview).toHaveBeenCalledWith("t1");
	});

	it("says the squad is empty", async () => {
		api.fetchPhysicalOverview.mockResolvedValue([]);
		show();
		expect(await screen.findByText("O plantel ainda não tem atletas.")).toBeInTheDocument();
	});

	it("shows why it could not load", async () => {
		api.fetchPhysicalOverview.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
