import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { playedGame } from "./calendarFixtures";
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
	it("saves a tick from the block at once, keeping what the coach wrote", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(
			<WeekObjectives
				week={week}
				offered={["Cobertura em cada 1x1"]}
				lastGame={playedGame(4, 2)}
				onSave={onSave}
			/>,
		);
		expect(screen.getByText("V 4-2")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Cobertura em cada 1x1" }));
		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(screen.getByRole("textbox", { name: "O que trabalhar" })).toHaveValue("Nota antiga");
		expect(onSave.mock.calls[0]?.[0].objectives).toEqual(["Cobertura em cada 1x1", "Nota antiga"]);
	});

	it("lets the coach write the week's objectives when the block offers none", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(
			<WeekObjectives
				week={{ ...week, objectives: [] }}
				offered={[]}
				lastGame={null}
				onSave={onSave}
			/>,
		);
		await userEvent.type(
			screen.getByRole("textbox", { name: "O que trabalhar" }),
			"Pressão após perda",
		);
		await userEvent.tab();
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({ objectives: ["Pressão após perda"] }),
			),
		);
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

	it("saves a note when its box is left, with no save button", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<WeekObjectives week={week} offered={[]} lastGame={null} onSave={onSave} />);
		expect(screen.queryByRole("button", { name: "Guardar semana" })).toBeNull();

		await userEvent.type(screen.getByRole("textbox", { name: "O que preparar" }), "Pressão alta");
		expect(onSave).not.toHaveBeenCalled();
		await userEvent.tab();

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({ opponentNotes: "Pressão alta" }),
			),
		);
		expect(await screen.findByText("Semana guardada")).toBeTruthy();
	});

	it("saves nothing when a box is left unchanged", async () => {
		const onSave = vi.fn();
		render(<WeekObjectives week={week} offered={[]} lastGame={null} onSave={onSave} />);
		await userEvent.click(screen.getByRole("textbox", { name: "O que preparar" }));
		await userEvent.tab();
		expect(onSave).not.toHaveBeenCalled();
	});
});
