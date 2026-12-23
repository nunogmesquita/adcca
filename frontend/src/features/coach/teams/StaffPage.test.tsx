import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamStaffMember } from "@/api/coachTeams";
import { StaffPage } from "./StaffPage";
import { type TeamContextValue, TeamProvider } from "./TeamContext";
import { featuresOfSport } from "./teamFeatures";

const api = vi.hoisted(() => ({
	fetchStaff: vi.fn(),
	fetchStaffCandidates: vi.fn(),
	addStaffMember: vi.fn(),
	createStaffPerson: vi.fn(),
	setStaffFunctions: vi.fn(),
	removeStaffMember: vi.fn(),
	STAFF_FUNCTIONS: [
		"TREINADOR_PRINCIPAL",
		"TREINADOR_ADJUNTO",
		"TREINADOR_GR",
		"PREPARADOR_FISICO",
		"DELEGADO",
		"FISIOTERAPEUTA",
		"TEAM_MANAGER",
		"ANALISTA",
		"OUTRO",
	],
}));
vi.mock("@/api/coachTeams", async (actual) => ({
	...api,
	teamStaffFunctions: (await actual<typeof import("@/api/coachTeams")>()).teamStaffFunctions,
}));
vi.mock("../components/FunctionsSection", () => ({
	FunctionsSection: () => <p>Funções da equipa</p>,
}));
vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({ profile: { id: "me" } }),
}));

const me: TeamStaffMember = {
	coachId: "me",
	name: "Eu Treinador",
	kind: "COACH",
	phone: null,
	photoUrl: null,
	functions: [{ function: "TREINADOR_PRINCIPAL", label: null }],
	roles: [],
};
const rita: TeamStaffMember = {
	coachId: "c2",
	name: "Rita Gomes",
	kind: "STAFF",
	phone: "912345678",
	photoUrl: null,
	functions: [{ function: "FISIOTERAPEUTA", label: null }],
	roles: [
		{ function: "FISIOTERAPEUTA", label: null },
		{ function: "DELEGADO", label: null },
	],
};

const onStaffChange = vi.fn();

function show(team: Partial<TeamContextValue> = {}) {
	render(
		<TeamProvider
			value={{
				teamId: "t1",
				teamName: "Iniciados A",
				sport: "Futsal",
				level: "Iniciados",
				onStaffChange,
				...team,
			}}
		>
			<StaffPage />
		</TeamProvider>,
	);
}

beforeEach(() => {
	for (const fn of Object.values(api))
		if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
	api.fetchStaff.mockResolvedValue([me, rita]);
	api.fetchStaffCandidates.mockResolvedValue([]);
	onStaffChange.mockReset();
});
afterEach(cleanup);

describe("StaffPage", () => {
	it("holds the team's functions under its people", async () => {
		show();
		const person = await screen.findByText("Rita Gomes");
		const functions = screen.getByText("Funções da equipa");
		expect(person.compareDocumentPosition(functions)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});

	it("holds only the people, with no level or tactics to set", async () => {
		show({
			nivel: "INTERMEDIARIO",
			tactics: ["GR+3x1"],
			features: { ...featuresOfSport("Futsal"), tagging: true, tactics: true },
		});
		expect(await screen.findByRole("heading", { name: "Equipa técnica" })).toBeInTheDocument();
		expect(screen.queryByText(/Nível de desempenho/)).toBeNull();
		expect(screen.queryByText(/Táticas da equipa/)).toBeNull();
	});

	it("lists the staff, marks the signed-in coach and tells the header who is on the team", async () => {
		show();
		expect(await screen.findByText("Rita Gomes")).toBeInTheDocument();
		expect(screen.getByText("Você")).toBeInTheDocument();
		expect(screen.getByText("Treinador principal")).toBeInTheDocument();
		await waitFor(() =>
			expect(onStaffChange).toHaveBeenLastCalledWith([
				{ id: "me", name: "Eu Treinador", photoUrl: null },
				{ id: "c2", name: "Rita Gomes", photoUrl: null },
			]),
		);
	});

	it("invites the coach to add someone when the team has no staff", async () => {
		api.fetchStaff.mockResolvedValue([]);
		show();
		expect(await screen.findByText("Ainda não há ninguém na equipa técnica.")).toBeInTheDocument();
	});

	it("changes a person's functions", async () => {
		api.setStaffFunctions.mockResolvedValue([
			me,
			{ ...rita, functions: [{ function: "DELEGADO", label: null }] },
		]);
		show();
		await screen.findByText("Rita Gomes");
		const card = screen.getByText("Rita Gomes").closest("li") as HTMLElement;
		await userEvent.click(within(card).getByRole("button", { name: "Alterar funções" }));
		expect(screen.queryByLabelText("Analista")).toBeNull();
		await userEvent.click(screen.getByRole("checkbox", { name: "Fisioterapeuta" }));
		await userEvent.click(screen.getByRole("checkbox", { name: "Delegado" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar funções" }));

		await waitFor(() =>
			expect(api.setStaffFunctions).toHaveBeenCalledWith("t1", "c2", [
				{ function: "DELEGADO", label: null },
			]),
		);
		expect(await screen.findByText("Delegado")).toBeInTheDocument();
	});

	it("asks before removing someone, then removes them", async () => {
		api.removeStaffMember.mockResolvedValue([me]);
		show();
		await screen.findByText("Rita Gomes");
		await userEvent.click(screen.getByRole("button", { name: "Remover da equipa: Rita Gomes" }));
		expect(screen.getByText("Remover Rita Gomes?")).toBeInTheDocument();
		expect(api.removeStaffMember).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("button", { name: "Remover" }));
		await waitFor(() => expect(api.removeStaffMember).toHaveBeenCalledWith("t1", "c2"));
		await waitFor(() => expect(screen.queryByText("Rita Gomes")).not.toBeInTheDocument());
	});

	it("shows an error when the staff can't be loaded", async () => {
		api.fetchStaff.mockRejectedValue(new Error("Sem permissão"));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
