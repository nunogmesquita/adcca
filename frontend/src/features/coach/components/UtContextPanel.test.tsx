import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { UtContextPanel } from "./UtContextPanel";

const api = vi.hoisted(() => ({ fetchPhysicalOverview: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

afterEach(cleanup);

const game = (startsAt: string, opponent: string, goalsFor: number | null) =>
	({
		id: startsAt,
		type: "GAME",
		startsAt,
		game: {
			homeAway: "HOME",
			opponent,
			result: { goalsFor, goalsAgainst: goalsFor == null ? null : 2 },
		},
	}) as unknown as TeamEvent;

describe("UtContextPanel", () => {
	it("shows the games around the session and who can't train", async () => {
		api.fetchPhysicalOverview.mockResolvedValue([
			{ athleteId: "a1", name: "Tomás", injury: { id: "i" } },
			{ athleteId: "a2", name: "Rui", injury: null },
		]);
		render(
			<UtContextPanel
				teamId="t"
				day="2026-11-05"
				events={[
					game("2026-10-31T11:00:00Z", "CD Monte", 4),
					game("2026-11-07T11:00:00Z", "GD Vilar", null),
				]}
			/>,
		);
		expect(await screen.findByText("Tomás")).toBeTruthy();
		expect(screen.getByText("V 4-2")).toHaveClass("bg-status-success-bg");
		expect(screen.getByText("V 4-2").parentElement).toHaveTextContent("V 4-2, CD Monte");
		// The game and its day sit on lines of their own, so neither breaks mid-way.
		expect(screen.getByText("ADCCA x GD Vilar")).toHaveClass("whitespace-nowrap");
		expect(screen.getByText("sábado, 7 de novembro")).toBeTruthy();
		expect(screen.getByText("Próximo jogo")).toHaveClass("whitespace-nowrap");
		expect(screen.getByText("1 de 2")).toBeTruthy();
	});
});
