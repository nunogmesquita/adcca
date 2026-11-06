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
	title: null,
	startsAt: "2026-10-13T17:00:00Z",
	endsAt: "2026-10-13T18:00:00Z",
	location: "Sala 2",
	attendanceTaken: false,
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

	it("says so when there are no trainings", () => {
		show({ sessions: [] });
		expect(screen.getByText("Sem treinos nos próximos dias.")).toBeInTheDocument();
	});

	it("shows the failure instead of the list", () => {
		show({ sessions: null, error: "Sem ligação" });
		expect(screen.getByText("Sem ligação")).toBeInTheDocument();
	});

	it("shows loading while they load", () => {
		show({ sessions: null });
		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});
});
