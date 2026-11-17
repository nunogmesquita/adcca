import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OpponentClub } from "@/api/opponentClubs";
import { ClubGrid } from "./ClubGrid";

afterEach(cleanup);

const club = (id: string, name: string, crestUrl: string | null): OpponentClub => ({
	id,
	name,
	initials: name.slice(0, 2).toUpperCase(),
	crestUrl,
	pavilionName: null,
	pavilionMapsUrl: null,
	games: 0,
	updatedByName: null,
	updatedAt: null,
});

describe("ClubGrid", () => {
	it("shows each club's crest, or its initials, and opens the one chosen", async () => {
		const onSelect = vi.fn();
		const braga = club("a", "SC Braga", "https://x/braga.png");
		render(
			<ClubGrid
				clubs={[braga, club("b", "AA Gualtar", null)]}
				onSelect={onSelect}
				emptyMessage="—"
			/>,
		);
		expect(screen.getByTestId("club-crest")).toHaveAttribute("src", "https://x/braga.png");
		expect(screen.getByText("AA")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "SC Braga" }));
		expect(onSelect).toHaveBeenCalledWith(braga);
	});

	it("says so when no club matches", () => {
		render(<ClubGrid clubs={[]} onSelect={vi.fn()} emptyMessage="Nenhum clube." />);
		expect(screen.getByText("Nenhum clube.")).toBeInTheDocument();
	});
});
