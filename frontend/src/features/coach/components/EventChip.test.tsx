import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameDetails, TeamEvent } from "@/api/coachCalendar";
import { EventChip } from "./EventChip";

afterEach(cleanup);

const game = (details: Partial<GameDetails>) =>
	({
		id: "g1",
		type: "GAME",
		title: null,
		startsAt: "2026-11-08T18:00:00Z",
		endsAt: "2026-11-08T19:00:00Z",
		location: "Pavilhão",
		game: {
			homeAway: "AWAY",
			opponent: "FC Marinhas",
			official: true,
			competition: "Campeonato Interdistrital",
			round: "4",
			venue: "Pavilhão de Marinhas",
			result: { goalsFor: null, goalsAgainst: null },
			...details,
		},
	}) as unknown as TeamEvent;

describe("EventChip", () => {
	it("says which game it is in a detailed list, not just Jogo", () => {
		render(<EventChip event={game({})} onSelect={vi.fn()} detailed />);
		const chip = screen.getByRole("button");
		expect(chip.textContent).toContain("FC Marinhas x ADCCA");
		expect(chip.textContent).toContain("Campeonato Interdistrital · 4ª J.");
		expect(chip.textContent).toContain("Pavilhão de Marinhas");
	});

	it("gives the score home team first once played, and names a friendly", () => {
		render(
			<EventChip
				event={game({ official: false, result: { goalsFor: 1, goalsAgainst: 3 } as never })}
				onSelect={vi.fn()}
				detailed
			/>,
		);
		expect(screen.getByRole("button").textContent).toContain(
			"FC Marinhas x ADCCA · Amigável · 3-1",
		);
	});

	it("keeps a compact chip short", () => {
		render(<EventChip event={game({})} onSelect={vi.fn()} />);
		expect(screen.getByRole("button").textContent).not.toContain("FC Marinhas");
	});
});
