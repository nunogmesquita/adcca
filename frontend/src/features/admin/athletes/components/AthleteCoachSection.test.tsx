import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AthleteCoachSection } from "./AthleteCoachSection";

const api = vi.hoisted(() => ({
	fetchAthleteCoachFamily: vi.fn(),
	linkCoachChild: vi.fn(),
	unlinkCoachChild: vi.fn(),
}));
vi.mock("@/api/coachFamily", () => api);
vi.mock("@/api/coaches", () => ({
	fetchCoaches: vi.fn(async () => [
		{ id: "c9", name: "Paula Lã", fullName: "Paula Lã", email: null, active: true, kind: "COACH" },
	]),
}));

beforeEach(() => {
	api.fetchAthleteCoachFamily.mockReset().mockResolvedValue({
		coaches: [
			{ coachId: "c1", name: "Rui Sá", active: false, linked: true, guardian: false },
			{
				coachId: "c2",
				name: "Ana Sá",
				active: true,
				linked: false,
				guardian: true,
				photoUrl: "https://files/ana.jpg",
			},
		],
		discountApplies: false,
	});
	api.linkCoachChild.mockReset().mockResolvedValue(undefined);
	api.unlinkCoachChild.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

function show() {
	render(
		<MemoryRouter>
			<AthleteCoachSection athleteId="a1" athleteName="Tiago" />
		</MemoryRouter>,
	);
}

describe("AthleteCoachSection", () => {
	it("shows each coach's photo, or their initials without one", async () => {
		show();

		await screen.findByRole("link", { name: "Ana Sá" });
		expect(document.querySelector('img[src="https://files/ana.jpg"]')).not.toBeNull();
		expect(screen.getByText("RS")).toBeInTheDocument();
	});

	it("links to each coach and tags the guardian and the inactive", async () => {
		show();

		expect(await screen.findByRole("link", { name: "Rui Sá" })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica/c1",
		);
		expect(screen.getByText("Inativo/a")).toBeInTheDocument();
		expect(screen.getByText("EE")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Remover Ana Sá" })).toBeNull();
	});

	it("removes a link, warning that the discount goes with it", async () => {
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Remover Rui Sá" }));

		expect(screen.getByText(/deixa de se aplicar/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));
		expect(api.unlinkCoachChild).toHaveBeenCalledWith("c1", "a1");
		await waitFor(() => expect(api.fetchAthleteCoachFamily).toHaveBeenCalledTimes(2));
	});

	it("links a searched coach", async () => {
		show();

		await userEvent.type(await screen.findByRole("combobox"), "paula");
		await userEvent.click(await screen.findByText("Paula Lã"));
		await userEvent.click(await screen.findByRole("button", { name: "Associar" }));

		expect(api.linkCoachChild).toHaveBeenCalledWith("c9", "a1");
	});
});
