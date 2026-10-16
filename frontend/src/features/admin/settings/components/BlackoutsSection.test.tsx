import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlackoutsSection } from "./BlackoutsSection";

const api = vi.hoisted(() => ({
	fetchSeasonBlackouts: vi.fn(),
	createSeasonBlackout: vi.fn(),
	deleteSeasonBlackout: vi.fn(),
}));
vi.mock("@/api/seasonBlackouts", () => api);

const natal = {
	id: "b1",
	season: "2026/2027",
	kind: "HOLIDAY" as const,
	name: "Natal",
	startDate: "2026-12-25",
	endDate: "2026-12-25",
	teamId: null,
};
const pausa = {
	...natal,
	id: "b2",
	kind: "SCHOOL_BREAK" as const,
	name: "Pausa do Natal",
	startDate: "2026-12-19",
	endDate: "2027-01-03",
};

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
	api.fetchSeasonBlackouts.mockResolvedValue([natal, pausa]);
});
afterEach(cleanup);

describe("BlackoutsSection", () => {
	it("lists the season's holidays and breaks with their dates", async () => {
		render(<BlackoutsSection season="2026/2027" />);
		expect(await screen.findByText("Natal")).toBeInTheDocument();
		expect(api.fetchSeasonBlackouts).toHaveBeenCalledWith("2026/2027");
		expect(screen.getAllByText("Pausa letiva").some((el) => el.tagName === "SPAN")).toBe(true);
		expect(screen.getByText(/19\/12\/2026 – 03\/01\/2027/)).toBeInTheDocument();
	});

	it("removes one and reloads", async () => {
		api.deleteSeasonBlackout.mockResolvedValue(undefined);
		render(<BlackoutsSection season="2026/2027" />);
		await userEvent.click(await screen.findByRole("button", { name: "Remover Natal" }));
		await waitFor(() => expect(api.deleteSeasonBlackout).toHaveBeenCalledWith("b1"));
		await waitFor(() => expect(api.fetchSeasonBlackouts).toHaveBeenCalledTimes(2));
	});

	it("adds a school break once name and dates are filled in", async () => {
		api.createSeasonBlackout.mockResolvedValue(pausa);
		render(<BlackoutsSection season="2026/2027" />);
		await screen.findByText("Natal");
		const add = screen.getByRole("button", { name: "Adicionar" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome/), "Pausa da Páscoa");
		await userEvent.type(screen.getByLabelText(/^De/), "2027-03-22");
		await userEvent.type(screen.getByLabelText(/^Até/), "2027-04-02");
		await userEvent.click(add);
		await waitFor(() =>
			expect(api.createSeasonBlackout).toHaveBeenCalledWith("2026/2027", {
				name: "Pausa da Páscoa",
				startDate: "2027-03-22",
				endDate: "2027-04-02",
				kind: "SCHOOL_BREAK",
			}),
		);
	});

	it("shows why something failed", async () => {
		api.fetchSeasonBlackouts.mockRejectedValue(new Error("Sem permissão"));
		render(<BlackoutsSection season="2026/2027" />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
