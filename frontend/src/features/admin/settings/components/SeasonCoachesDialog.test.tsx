import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SeasonCoachesDialog } from "./SeasonCoachesDialog";

const mockFetchSeasonCoaches = vi.fn();
const mockFetchCoaches = vi.fn();
const mockAssignSeasonCoach = vi.fn();
const mockUnassignSeasonCoach = vi.fn();

vi.mock("@/api/admin", () => ({
	fetchSeasonCoaches: (...a: unknown[]) => mockFetchSeasonCoaches(...a),
	fetchCoaches: (...a: unknown[]) => mockFetchCoaches(...a),
	assignSeasonCoach: (...a: unknown[]) => mockAssignSeasonCoach(...a),
	unassignSeasonCoach: (...a: unknown[]) => mockUnassignSeasonCoach(...a),
}));

const season = { id: "s1", name: "2025/2026", active: true };

const coachA = {
	id: "c1",
	name: "Ana",
	sports: ["Futsal"],
	phone: null,
	email: null,
};
const coachB = {
	id: "c2",
	name: "Bruno",
	sports: ["Voleibol"],
	phone: null,
	email: null,
};

describe("SeasonCoachesDialog", () => {
	afterEach(() => cleanup());

	beforeEach(() => {
		mockFetchSeasonCoaches.mockReset().mockResolvedValue([coachA]);
		mockFetchCoaches.mockReset().mockResolvedValue([
			{ ...coachA, hasAccount: false, birthDate: null, nif: null, cc: null, monthlyPayment: null },
			{ ...coachB, hasAccount: false, birthDate: null, nif: null, cc: null, monthlyPayment: null },
		]);
		mockAssignSeasonCoach.mockReset().mockResolvedValue([coachA, coachB]);
		mockUnassignSeasonCoach.mockReset().mockResolvedValue(undefined);
	});

	it("lists assigned coaches and only offers unassigned ones to add", async () => {
		render(<SeasonCoachesDialog season={season} onClose={() => {}} />);

		await waitFor(() => expect(screen.getByText("Ana")).toBeInTheDocument());

		// Bruno (unassigned) is an option in the select, Ana (assigned) is not an addable option
		const select = screen.getByLabelText("Adicionar treinador") as HTMLSelectElement;
		const optionValues = Array.from(select.options).map((o) => o.textContent);
		expect(optionValues).toContain("Bruno");
		expect(optionValues).not.toContain("Ana");
	});

	it("assigns a coach and refreshes the list", async () => {
		const user = userEvent.setup();
		render(<SeasonCoachesDialog season={season} onClose={() => {}} />);

		await waitFor(() => expect(screen.getByText("Ana")).toBeInTheDocument());

		await user.selectOptions(screen.getByLabelText("Adicionar treinador"), "c2");
		await user.click(screen.getByText("Adicionar"));

		await waitFor(() => expect(mockAssignSeasonCoach).toHaveBeenCalledWith("s1", "c2"));
		await waitFor(() => expect(screen.getByText("Bruno")).toBeInTheDocument());
	});

	it("unassigns a coach", async () => {
		const user = userEvent.setup();
		render(<SeasonCoachesDialog season={season} onClose={() => {}} />);

		await waitFor(() => expect(screen.getByText("Ana")).toBeInTheDocument());

		await user.click(screen.getByText("Remover"));

		await waitFor(() => expect(mockUnassignSeasonCoach).toHaveBeenCalledWith("s1", "c1"));
		await waitFor(() =>
			expect(screen.getByText("Nenhum treinador atribuído a esta época.")).toBeInTheDocument(),
		);
	});
});
