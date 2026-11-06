import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
import { PlantelPage } from "./PlantelPage";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({ fetchSquad: vi.fn() }));

vi.mock("@/api/coachTeams", () => ({ fetchSquad: api.fetchSquad }));
vi.mock("@/api/coachAttendance", () => ({
	fetchAttendanceSummary: () =>
		Promise.resolve([{ athleteId: "Tomás Ferreira", sessions: 4, attended: 3, percent: 75 }]),
}));
vi.mock("./CompetitionCard", () => ({ CompetitionCard: () => <p>Classificação</p> }));
vi.mock("./AthleteDetailModal", () => ({
	AthleteDetailModal: ({ athlete }: { athlete: SquadAthlete }) => <p>Detalhe de {athlete.name}</p>,
}));

function athlete(
	name: string,
	jersey: number | null,
	status?: "INJURED" | "RECOVERING",
): SquadAthlete {
	return {
		athleteId: name,
		name,
		birthDate: "2013-01-01",
		gender: "M",
		jerseyNumber: jersey,
		position: null,
		photoUrl: null,
		height: null,
		weight: null,
		injury: status ? { description: null, expectedReturn: null, stage: 2 } : null,
		physicalConsent: true,
		emd: null,
	};
}

function show(sport = "Futsal") {
	return render(
		<TeamProvider value={{ teamId: "t1", teamName: "Iniciados A", sport, level: "Iniciados" }}>
			<PlantelPage />
		</TeamProvider>,
	);
}

function names() {
	return within(screen.getByRole("list"))
		.getAllByRole("button")
		.map((b) => b.getAttribute("aria-label")?.split(":")[0]);
}

beforeEach(() => {
	api.fetchSquad.mockReset();
});

afterEach(() => {
	cleanup();
});

describe("PlantelPage", () => {
	it("lists the squad by shirt number and shows the standings", async () => {
		api.fetchSquad.mockResolvedValue([athlete("Rui", 9), athlete("Ana", 3), athlete("Zé", null)]);

		show();

		await screen.findByRole("list");
		expect(names()).toEqual(["Ana", "Rui", "Zé"]);
		expect(screen.getByText("Classificação")).toBeInTheDocument();
	});

	it("can put injured athletes first, or sort by name", async () => {
		api.fetchSquad.mockResolvedValue([
			athlete("Rui", 1),
			athlete("Ana", 2, "INJURED"),
			athlete("Bea", 3, "RECOVERING"),
		]);
		show();
		await screen.findByRole("list");

		await userEvent.selectOptions(screen.getByRole("combobox"), "status");
		expect(names()).toEqual(["Ana", "Bea", "Rui"]);

		await userEvent.selectOptions(screen.getByRole("combobox"), "name");
		expect(names()).toEqual(["Ana", "Bea", "Rui"]);
	});

	it("opens the athlete details", async () => {
		api.fetchSquad.mockResolvedValue([athlete("Rui", 9)]);
		show();

		await userEvent.click(await screen.findByRole("button", { name: /Rui/ }));

		expect(screen.getByText("Detalhe de Rui")).toBeInTheDocument();
	});

	it("shows only the error, without the standings, when the squad fails to load", async () => {
		api.fetchSquad.mockRejectedValue(new Error("Sem permissão"));

		show();

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem permissão");
		expect(screen.queryByText("Classificação")).toBeNull();
		expect(screen.queryByRole("list")).toBeNull();
	});

	it("tells the coach when nobody is enrolled yet", async () => {
		api.fetchSquad.mockResolvedValue([]);

		show();

		expect(await screen.findByText(/atletas/i)).toBeInTheDocument();
		expect(screen.queryByRole("list")).toBeNull();
	});

	it("shows a team of a simple sport by name, with no shirt numbers, sorting or standings", async () => {
		api.fetchSquad.mockResolvedValue([athlete("Rita", 7), athlete("Ana", null)]);
		show("Xadrez");

		expect(await screen.findByText("Rita")).toBeInTheDocument();
		expect(names()).toEqual(["Rita", "Ana"].sort());
		expect(screen.queryByText("7")).toBeNull();
		expect(screen.queryByRole("option", { name: /camisola/i })).toBeNull();
		expect(screen.queryByText("Classificação")).toBeNull();
	});
});
