import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Coach } from "@/api/coaches";
import { CoachFamilySection } from "./CoachFamilySection";

const api = vi.hoisted(() => ({
	fetchCoachFamily: vi.fn(),
	fetchAthleteCoachFamily: vi.fn(),
	linkCoachChild: vi.fn(),
	unlinkCoachChild: vi.fn(),
}));
vi.mock("@/api/coachFamily", () => api);
vi.mock("@/api/athletes", () => ({
	searchAthletesAdmin: vi.fn(async () => [
		{ id: "a3", name: "Marta Sá", birthDate: "2016-01-09", parentName: "Ana Sá" },
	]),
}));

const coach = { id: "c1", name: "Rui Sá", kind: "COACH", active: true } as Coach;

beforeEach(() => {
	api.fetchCoachFamily.mockReset().mockResolvedValue({
		children: [
			{
				athleteId: "a1",
				name: "Tiago Sá",
				gender: "M",
				archived: false,
				linked: true,
				guardian: false,
				photoUrl: "https://files/tiago.jpg",
			},
			{
				athleteId: "a2",
				name: "Rita Costa Sá",
				gender: "F",
				archived: true,
				linked: false,
				guardian: true,
				photoUrl: null,
			},
		],
		guardianRecords: [{ parentId: "p1", name: "Rui Sá" }],
	});
	api.fetchAthleteCoachFamily.mockReset().mockResolvedValue({ coaches: [] });
	api.linkCoachChild.mockReset().mockResolvedValue(undefined);
	api.unlinkCoachChild.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

function show(value = coach) {
	render(
		<MemoryRouter>
			<CoachFamilySection coach={value} />
		</MemoryRouter>,
	);
}

describe("CoachFamilySection", () => {
	it("lists the children and the coach's own guardian record", async () => {
		show();

		expect(await screen.findByRole("link", { name: "Tiago Sá" })).toHaveAttribute(
			"href",
			"/admin/atletas/a1",
		);
		expect(screen.getByRole("link", { name: "Rui Sá" })).toHaveAttribute(
			"href",
			"/admin/encarregados-educacao/p1",
		);
		expect(screen.getByText("EE")).toBeInTheDocument();
		expect(screen.getByText("Arquivada")).toBeInTheDocument();
	});

	it("shows each child's photo, or their first and last initials without one", async () => {
		show();

		await screen.findByRole("link", { name: "Tiago Sá" });

		expect(document.querySelector('img[src="https://files/tiago.jpg"]')).not.toBeNull();
		expect(screen.getByText("RS")).toBeInTheDocument();
	});

	it("only removes a link an admin made, after confirming", async () => {
		show();

		await screen.findByText("Tiago Sá");
		expect(screen.queryByRole("button", { name: "Remover Rita Costa Sá" })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Remover Tiago Sá" }));
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));

		expect(api.unlinkCoachChild).toHaveBeenCalledWith("c1", "a1");
		await waitFor(() => expect(api.fetchCoachFamily).toHaveBeenCalledTimes(2));
	});

	it("links a searched athlete", async () => {
		show();

		await userEvent.type(await screen.findByRole("combobox"), "marta");
		await userEvent.click(await screen.findByText("Marta Sá"));
		await userEvent.click(await screen.findByRole("button", { name: "Associar" }));

		expect(api.linkCoachChild).toHaveBeenCalledWith("c1", "a3");
	});

	it("adds nothing to an inactive coach", async () => {
		show({ ...coach, active: false });

		await screen.findByText("Tiago Sá");
		expect(screen.queryByRole("combobox")).toBeNull();
	});
});
