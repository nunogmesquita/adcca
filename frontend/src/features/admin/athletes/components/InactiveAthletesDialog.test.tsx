import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InactiveAthletesDialog } from "./InactiveAthletesDialog";

const api = vi.hoisted(() => ({
	fetchInactiveAthletes: vi.fn(),
	archiveInactiveAthletes: vi.fn(),
}));
vi.mock("@/api/athleteLifecycle", () => api);

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("InactiveAthletesDialog", () => {
	it("works on the season the Atletas page is showing", async () => {
		api.fetchInactiveAthletes.mockResolvedValue([
			{ id: "a1", name: "Rui Sá", parentName: "Rita Sá", lastSeason: "2026/2027" },
		]);
		api.archiveInactiveAthletes.mockResolvedValue(1);
		const onArchived = vi.fn();
		render(<InactiveAthletesDialog season="2027/2028" onClose={vi.fn()} onArchived={onArchived} />);

		expect(
			await screen.findByRole("dialog", { name: "Atletas sem inscrição em 2027/2028" }),
		).toBeInTheDocument();
		expect(api.fetchInactiveAthletes).toHaveBeenCalledWith("2027/2028");
		await userEvent.click(await screen.findByRole("button", { name: "Arquivar 1" }));

		await waitFor(() => expect(onArchived).toHaveBeenCalledWith(1));
		expect(api.archiveInactiveAthletes).toHaveBeenCalledWith(["a1"], "2027/2028");
	});

	it("archives every listed athlete except the ones unticked", async () => {
		api.fetchInactiveAthletes.mockResolvedValue([
			{ id: "a", name: "Ana", parentName: "Maria", lastSeason: "2025/2026" },
			{ id: "b", name: "Bruno", parentName: "João", lastSeason: null },
		]);
		api.archiveInactiveAthletes.mockResolvedValue(1);
		const onArchived = vi.fn();
		render(<InactiveAthletesDialog season="2026/2027" onClose={vi.fn()} onArchived={onArchived} />);

		expect(await screen.findByText("Maria · Última época: 2025/2026")).toBeInTheDocument();
		expect(screen.getByText("João · Nunca inscrito/a")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("checkbox", { name: /Bruno/ }));
		await userEvent.click(screen.getByRole("button", { name: "Arquivar 1" }));

		await waitFor(() => expect(onArchived).toHaveBeenCalledWith(1));
		expect(api.archiveInactiveAthletes).toHaveBeenCalledWith(["a"], "2026/2027");
	});

	it("says when everyone renewed", async () => {
		api.fetchInactiveAthletes.mockResolvedValue([]);
		render(<InactiveAthletesDialog season="2026/2027" onClose={vi.fn()} onArchived={vi.fn()} />);

		expect(await screen.findByText(/Todos os atletas ativos/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Arquivar 0" })).toBeDisabled();
	});
});
