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
	fetchAthletes: vi.fn(async () => [{ id: "a3", name: "Marta Sá", parentName: "Ana Sá" }]),
}));

const coach = { id: "c1", name: "Rui Sá", kind: "COACH", active: true } as Coach;

beforeEach(() => {
	api.fetchCoachFamily.mockReset().mockResolvedValue({
		children: [
			{ athleteId: "a1", name: "Tiago", archived: false, linked: true, guardian: false },
			{ athleteId: "a2", name: "Rita", archived: true, linked: false, guardian: true },
		],
		guardianRecords: [{ parentId: "p1", name: "Rui Sá" }],
	});
	api.fetchAthleteCoachFamily.mockReset().mockResolvedValue({ coaches: [], discountApplies: true });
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

		expect(await screen.findByRole("link", { name: "Tiago" })).toHaveAttribute(
			"href",
			"/admin/atletas/a1",
		);
		expect(screen.getByRole("link", { name: "Rui Sá" })).toHaveAttribute(
			"href",
			"/admin/encarregados-educacao/p1",
		);
		expect(screen.getByText("EE")).toBeInTheDocument();
		expect(screen.getByText("Arquivado")).toBeInTheDocument();
	});

	it("only removes a link an admin made, after confirming", async () => {
		show();

		await screen.findByText("Tiago");
		expect(screen.queryByRole("button", { name: "Remover Rita" })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Remover Tiago" }));
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));

		expect(api.unlinkCoachChild).toHaveBeenCalledWith("c1", "a1");
		await waitFor(() => expect(api.fetchCoachFamily).toHaveBeenCalledTimes(2));
	});

	it("links a searched athlete", async () => {
		show();

		await userEvent.type(await screen.findByRole("combobox"), "marta");
		await userEvent.click(await screen.findByText("Marta Sá"));
		await userEvent.click(await screen.findByRole("button", { name: "Associar" }));

		expect(api.linkCoachChild).toHaveBeenCalledWith("c1", "a3", false);
	});

	it("adds nothing to an inactive coach", async () => {
		show({ ...coach, active: false });

		await screen.findByText("Tiago");
		expect(screen.queryByRole("combobox")).toBeNull();
	});
});
