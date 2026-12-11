import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { WeekObjectives } from "./WeekObjectives";

afterEach(cleanup);

const week = {
	weekStart: "2026-11-02",
	objectives: ["Nota antiga"],
	lastGameNotes: null,
	opponentNotes: null,
	sessions: [],
};

describe("WeekObjectives", () => {
	it("picks from the block and keeps what the week already had", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(
			<WeekObjectives
				week={week}
				offered={["Cobertura em cada 1x1"]}
				lastGame="V 4-2, CD Monte"
				onSave={onSave}
			/>,
		);
		expect(screen.getByText("V 4-2, CD Monte")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Cobertura em cada 1x1" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar semana" }));
		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0]?.[0].objectives).toEqual(["Nota antiga", "Cobertura em cada 1x1"]);
	});

	it("points to the block when there is nothing to pick", () => {
		render(
			<WeekObjectives
				week={{ ...week, objectives: [] }}
				offered={[]}
				lastGame={null}
				onSave={vi.fn()}
			/>,
		);
		expect(screen.getByText(/Acrescente objetivos ao bloco/)).toBeTruthy();
	});

	it("tells the week's game under Adversário", () => {
		const game = {
			id: "g1",
			type: "GAME",
			title: null,
			startsAt: "2026-11-07T15:00:00Z",
			endsAt: "2026-11-07T16:00:00Z",
			location: null,
			timeTbd: false,
			game: {
				homeAway: "AWAY",
				opponent: "ACR Soutelo",
				official: true,
				competition: "Campeonato Interdistrital",
				round: "5",
				venue: "Pavilhão de Soutelo",
				result: { goalsFor: null, goalsAgainst: null },
			},
		} as unknown as TeamEvent;
		render(
			<MemoryRouter>
				<WeekObjectives
					week={week}
					offered={[]}
					lastGame={null}
					games={[game]}
					teamId="t1"
					onSave={vi.fn()}
				/>
			</MemoryRouter>,
		);
		const link = screen.getByRole("link", { name: "ACR Soutelo x ADCCA" });
		expect(link.getAttribute("href")).toBe("/treinador/equipas/t1/jogos/g1");
		expect(document.body.textContent).toContain("sábado, 7 de novembro, 15h00");
		expect(screen.getByText("Campeonato Interdistrital · 5ª J.")).toBeTruthy();
		expect(screen.getByText("Pavilhão de Soutelo")).toBeTruthy();
	});
});
