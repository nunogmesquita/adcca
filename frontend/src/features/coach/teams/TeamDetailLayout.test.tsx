import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { liveStore } from "../live/liveQueue";
import type { GameSnapshot } from "../live/liveSnapshot";
import { TeamDetailLayout } from "./TeamDetailLayout";
import { featuresOfSport } from "./teamFeatures";

const api = vi.hoisted(() => ({ fetchTeamById: vi.fn() }));
vi.mock("@/api/teams", () => api);
const staffApi = vi.hoisted(() => ({
	fetchStaff: vi.fn(),
	fetchCompetitions: vi.fn().mockResolvedValue([]),
	fetchTeamAccess: vi.fn(),
}));
vi.mock("@/api/coachTeams", () => staffApi);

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
	staffApi.fetchStaff.mockReset();
	staffApi.fetchCompetitions.mockReset();
	staffApi.fetchCompetitions.mockResolvedValue([]);
	staffApi.fetchStaff.mockResolvedValue([]);
	staffApi.fetchTeamAccess.mockReset().mockResolvedValue({ editable: true });
});
afterEach(cleanup);

describe("TeamDetailLayout", () => {
	it("shows the staff photos in the header once the staff list arrives", async () => {
		api.fetchTeamById.mockResolvedValue(team);
		staffApi.fetchStaff.mockResolvedValue([
			{
				coachId: "c1",
				name: "Marta Reis",
				photoUrl: "https://img.example/marta.jpg",
				functions: [],
			},
		]);
		show();
		expect(await screen.findByRole("img", { name: "Marta Reis" })).toHaveAttribute(
			"src",
			"https://img.example/marta.jpg",
		);
	});

	it("shows the team's level as Nível beside its sport and escalão, with the FPF meaning", async () => {
		api.fetchTeamById.mockResolvedValue({
			id: "t1",
			name: "Iniciados A",
			sport: "Futsal",
			level: "Iniciados",
			coaches: [],
			schedule: [],
			nivel: "INTERMEDIARIO",
			ageRules: null,
		});
		show();
		const header = await screen.findByRole("banner");
		await waitFor(() =>
			expect(header.textContent).toContain("Futsal · Iniciados·Nível Intermediário"),
		);
		await userEvent.click(screen.getByRole("button", { name: /Nível Intermediário/ }));
		expect(await screen.findByText(/Organização posicional e estrutural/)).toBeInTheDocument();
		expect(screen.getByText(/etapas de formação do jogador de futsal da FPF/)).toBeInTheDocument();
	});

	it("gives a volleyball team its plan, games and squad tabs, but no Físico, warm-up or caderno", async () => {
		api.fetchTeamById.mockResolvedValue({
			id: "t1",
			name: "Infantis",
			sport: "Voleibol",
			level: "Infantis",
			coaches: [],
			schedule: [],
			nivel: null,
			ageRules: null,
			features: featuresOfSport("Voleibol"),
		});
		show();
		for (const tab of ["Planos", "Jogos", "Estatísticas", "Plantel"]) {
			expect(await screen.findByRole("link", { name: tab })).toBeInTheDocument();
		}
		expect(screen.queryByRole("link", { name: "Físico" })).toBeNull();
		expect(screen.queryByRole("link", { name: "Aquecimento" })).toBeNull();
		expect(screen.queryByRole("link", { name: "Caderno tático" })).toBeNull();
	});

	it("opens from a saved game when there is no connection", async () => {
		const saved = { gameId: "g1", teamId: "t1", teamName: "Iniciados A" };
		await liveStore().saveSnapshot({
			...saved,
			sport: "Futsal",
			level: "Iniciados",
		} as GameSnapshot);
		api.fetchTeamById.mockRejectedValue(new TypeError("Failed to fetch"));
		show();
		expect(await screen.findByRole("heading", { name: "Iniciados A" })).toBeInTheDocument();
		expect(screen.getByText("Conteúdo do plantel")).toBeInTheDocument();
		await liveStore().forget("g1");
	});

	it("shows the failure when nothing is saved for the team", async () => {
		api.fetchTeamById.mockRejectedValue(new TypeError("Failed to fetch"));
		show();
		expect(await screen.findByText("Failed to fetch")).toBeInTheDocument();
	});

	it("shows the team header, the built tabs and the page under them", async () => {
		api.fetchTeamById.mockResolvedValue(team);
		show();
		expect(await screen.findByRole("heading", { name: "Iniciados A" })).toBeInTheDocument();
		expect(screen.getByText("Futsal · Iniciados")).toBeInTheDocument();
		const tabs = screen.getByRole("navigation", { name: "Secções da equipa" });
		expect(tabs).toHaveTextContent("Plantel");
		expect(tabs).toHaveTextContent("Equipa técnica");
		expect(tabs).not.toHaveTextContent("Macrociclo");
		const names = within(tabs)
			.getAllByRole("link")
			.map((l) => l.textContent);
		expect(names.indexOf("UT")).toBe(names.indexOf("Planos") + 1);
		expect(screen.getByText("Conteúdo do plantel")).toBeInTheDocument();
	});

	it("gives a team of a simple sport only its attendance, trainings and gallery", async () => {
		api.fetchTeamById.mockResolvedValue({ ...team, sport: "Xadrez", level: "Sub-10" });
		show();
		expect(await screen.findByRole("heading", { name: "Iniciados A" })).toBeInTheDocument();
		const tabs = screen.getByRole("navigation", { name: "Secções da equipa" });
		expect(
			within(tabs)
				.getAllByRole("link")
				.map((l) => l.textContent),
		).toEqual(["Presenças", "Treinos", "Galeria"]);
	});

	it("scrolls the open section's tab into view, for a phone where most tabs sit off to the right", async () => {
		const scrolled: string[] = [];
		const original = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = function (this: Element) {
			scrolled.push(this.textContent ?? "");
		};
		try {
			api.fetchTeamById.mockResolvedValue(team);
			show();
			await screen.findByText("Conteúdo do plantel");
			// The tab scrolls in an effect after the render, which a slow machine runs a little later.
			await waitFor(() => expect(scrolled).toContain("Plantel"));
		} finally {
			Element.prototype.scrollIntoView = original;
		}
	});

	it("opens the staff tab", async () => {
		api.fetchTeamById.mockResolvedValue(team);
		show("/treinador/equipas/t1/equipa-tecnica");
		expect(await screen.findByText("Conteúdo da equipa técnica")).toBeInTheDocument();
	});

	it("opens another coach's team read-only, and says so", async () => {
		api.fetchTeamById.mockResolvedValue(team);
		staffApi.fetchTeamAccess.mockResolvedValue({ editable: false });
		show();
		expect(await screen.findByText("Conteúdo do plantel")).toBeInTheDocument();
		expect(screen.getByText(/Só consulta/)).toBeInTheDocument();
	});

	it("shows no read-only note on the coach's own team", async () => {
		api.fetchTeamById.mockResolvedValue(team);
		show();
		expect(await screen.findByText("Conteúdo do plantel")).toBeInTheDocument();
		expect(screen.queryByText(/Só consulta/)).not.toBeInTheDocument();
	});

	it("says so when the team can't be loaded", async () => {
		api.fetchTeamById.mockImplementation(() => Promise.reject(new Error("Equipa não encontrada")));
		show();
		expect(await screen.findByText("Equipa não encontrada")).toBeInTheDocument();
	});
});
