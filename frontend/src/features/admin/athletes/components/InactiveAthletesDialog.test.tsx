import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { archiveInactiveAthletes, fetchInactiveAthletes } from "@/api/athleteLifecycle";
import { InactiveAthletesDialog } from "./InactiveAthletesDialog";

vi.mock("@/api/athleteLifecycle", () => ({
	fetchInactiveAthletes: vi.fn(),
	archiveInactiveAthletes: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("InactiveAthletesDialog", () => {
	it("archives every listed athlete except the ones unticked", async () => {
		vi.mocked(fetchInactiveAthletes).mockResolvedValue([
			{ id: "a", name: "Ana", parentName: "Maria", lastSeason: "2025/2026" },
			{ id: "b", name: "Bruno", parentName: "João", lastSeason: null },
		]);
		vi.mocked(archiveInactiveAthletes).mockResolvedValue(1);
		const onArchived = vi.fn();
		render(<InactiveAthletesDialog onClose={vi.fn()} onArchived={onArchived} />);

		expect(await screen.findByText("Maria · Última época: 2025/2026")).toBeInTheDocument();
		expect(screen.getByText("João · Nunca inscrito/a")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("checkbox", { name: /Bruno/ }));
		await userEvent.click(screen.getByRole("button", { name: "Arquivar 1" }));

		await waitFor(() => expect(onArchived).toHaveBeenCalledWith(1));
		expect(archiveInactiveAthletes).toHaveBeenCalledWith(["a"]);
	});

	it("says when everyone renewed", async () => {
		vi.mocked(fetchInactiveAthletes).mockResolvedValue([]);
		render(<InactiveAthletesDialog onClose={vi.fn()} onArchived={vi.fn()} />);

		expect(await screen.findByText(/Todos os atletas ativos/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Arquivar 0" })).toBeDisabled();
	});
});
