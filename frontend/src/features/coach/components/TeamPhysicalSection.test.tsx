import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamPhysicalSection } from "./TeamPhysicalSection";

const api = vi.hoisted(() => ({
	fetchAssessments: vi.fn(),
	fetchFitnessEvolution: vi.fn(async () => []),
}));
vi.mock("@/api/coachPhysical", () => api);

const show = () =>
	render(
		<MemoryRouter>
			<TeamPhysicalSection teamId="t1" teamName="Iniciados A" />
		</MemoryRouter>,
	);

beforeEach(() => {
	api.fetchAssessments.mockReset();
});
afterEach(cleanup);

describe("TeamPhysicalSection", () => {
	it("lists the team's testing sessions, each leading to its results", async () => {
		api.fetchAssessments.mockResolvedValue([
			{ id: "s1", assessedOn: "2026-10-10", title: "Início de época", athletes: 1, values: 3 },
		]);
		show();
		expect(screen.getByRole("heading", { name: "Relatório físico" })).toBeInTheDocument();
		expect(await screen.findByRole("link", { name: /Início de época/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/t1/fisico/avaliacoes/s1",
		);
		expect(api.fetchAssessments).toHaveBeenCalledWith("t1");
	});

	it("shows why it could not load", async () => {
		api.fetchAssessments.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
