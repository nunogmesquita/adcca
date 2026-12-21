import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { CoachSession } from "@/api/coachSessions";
import { TodaySessions } from "./TodaySessions";

afterEach(cleanup);

const session = (overrides: Partial<CoachSession> = {}): CoachSession => ({
	eventId: "e1",
	teamId: "t1",
	teamName: "Xadrez A",
	sport: "Xadrez",
	level: "Sub-10",
	type: "TRAINING",
	title: null,
	startsAt: "2026-10-13T17:00:00Z",
	endsAt: "2026-10-13T18:00:00Z",
	location: "Sala 2",
	attendanceTaken: false,
	game: null,
	...overrides,
});

function show(props: Partial<React.ComponentProps<typeof TodaySessions>> = {}) {
	render(
		<MemoryRouter>
			<TodaySessions sessions={[session()]} today="2026-10-13" {...props} />
		</MemoryRouter>,
	);
}

describe("TodaySessions", () => {
	it("leads each training to its attendance sheet, in Lisbon time, under Hoje", () => {
		show();

		expect(screen.getByRole("heading", { name: "Hoje" })).toBeInTheDocument();
		const link = screen.getByRole("link", { name: /Xadrez A/ });
		expect(link).toHaveAttribute("href", "/treinador/equipas/t1/presencas/e1");
		expect(link).toHaveTextContent("18:00");
		expect(link).toHaveTextContent("Sala 2");
		expect(link).toHaveTextContent("Registar presenças");
	});

	it("says when the attendance of a training was taken", () => {
		show({ sessions: [session({ attendanceTaken: true })] });
		expect(screen.getByText("Presenças registadas")).toBeInTheDocument();
	});

	it("groups the trainings of other days under their own day", () => {
		show({
			sessions: [
				session(),
				session({
					eventId: "e2",
					startsAt: "2026-10-15T17:00:00Z",
					endsAt: "2026-10-15T18:00:00Z",
				}),
			],
		});
		const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
		expect(headings[0]).toBe("Hoje");
		expect(headings[1]).toMatch(/quinta-feira/);
		expect(within(screen.getAllByRole("list")[1] as HTMLElement).getAllByRole("link")).toHaveLength(
			1,
		);
	});

	it("says so when there is nothing on", () => {
		show({ sessions: [] });
		expect(screen.getByText("Sem eventos nos próximos dias.")).toBeInTheDocument();
	});

	it("shows the failure instead of the list", () => {
		show({ sessions: null, error: "Sem ligação" });
		expect(screen.getByText("Sem ligação")).toBeInTheDocument();
	});

	it("shows loading while they load", () => {
		show({ sessions: null });
		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("leads a game to its call-up while it has nobody in it, then to the game", () => {
		const game = { opponent: "FC Marinhas", homeAway: "HOME" as const, callUpDone: false };
		show({
			sessions: [
				session({ eventId: "g1", type: "GAME", game }),
				session({
					eventId: "g2",
					type: "GAME",
					game: { ...game, callUpDone: true, homeAway: "AWAY" },
				}),
			],
		});
		const [first, second] = screen.getAllByRole("link");
		expect(first).toHaveAttribute("href", "/treinador/equipas/t1/jogos/g1/convocatoria");
		expect(first).toHaveTextContent("vs FC Marinhas · Casa");
		expect(first).toHaveTextContent("Convocatória");
		expect(second).toHaveAttribute("href", "/treinador/equipas/t1/jogos/g2");
		expect(second).toHaveTextContent("Fora");
		expect(second).toHaveTextContent("Ver jogo");
	});

	it("shows any other event with its kind, leading to the week's plan", () => {
		show({ sessions: [session({ type: "MEETING_PARENTS", title: "Início de época" })] });
		const link = screen.getByRole("link", { name: /Xadrez A/ });
		expect(link).toHaveAttribute("href", "/treinador/equipas/t1/planos/microciclo");
		expect(link).toHaveTextContent("Início de época");
		expect(link).toHaveTextContent("Reunião com pais");
		expect(link).not.toHaveTextContent("Registar presenças");
	});
});
