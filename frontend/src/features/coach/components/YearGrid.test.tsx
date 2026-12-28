import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { SeasonPlan } from "@/api/coachPlan";
import { holiday, training } from "./calendarFixtures";
import { YearGrid } from "./YearGrid";

afterEach(cleanup);

const block = {
	id: "b1",
	name: "Contenção",
	startsOn: "2026-09-07",
	endsOn: "2026-09-20",
	principles: [],
	objectives: [],
};
const plan: SeasonPlan = {
	competitiveStart: "2026-10-03",
	competitiveEnd: "2027-05-29",
	objectives: null,
	blocks: [block],
};

function show(events: TeamEvent[] = [], blackouts = [holiday]) {
	const handlers = { onSelectDay: vi.fn(), onSelectBlock: vi.fn() };
	render(
		<YearGrid
			months={["2026-09", "2026-10"]}
			today="2026-09-14"
			plan={plan}
			events={events}
			blackouts={blackouts}
			seasonStart="2026-09-01"
			{...handlers}
		/>,
	);
	return handlers;
}

describe("YearGrid", () => {
	it("shows the months, the block and the periods", () => {
		show();
		expect(screen.getByText("setembro")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Contenção" })).toBeTruthy();
		expect(screen.getByText("Pré-comp.")).toBeTruthy();
		expect(screen.getByText("Período competitivo")).toBeTruthy();
	});

	it("opens a day and a block", async () => {
		const handlers = show();
		await userEvent.click(screen.getByRole("button", { name: /^2026-09-10/ }));
		expect(handlers.onSelectDay).toHaveBeenCalledWith("2026-09-10");
		await userEvent.click(screen.getByRole("button", { name: "Contenção" }));
		expect(handlers.onSelectBlock).toHaveBeenCalledWith(block);
	});

	it("writes in each day what is on it", () => {
		show([training("t", "2026-09-15", 7)]);
		expect(screen.getByRole("button", { name: "2026-09-15: UT 7" })).toHaveTextContent("UT 7");
		expect(
			screen.getByRole("button", { name: /^2026-10-05: Implantação da República/ }),
		).toHaveTextContent("Feriado");
	});

	it("shows a training kept on a holiday, with the holiday still named", () => {
		show([training("t", "2026-10-05", 9)]);
		const day = screen.getByRole("button", { name: /^2026-10-05: Implantação da República/ });
		expect(day).toHaveTextContent("UT 9");
		expect(day).toHaveTextContent("Feriado");
	});

	it("numbers the weeks from the season start", () => {
		show();
		expect(screen.getAllByText("Semana 1").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Semana 2").length).toBeGreaterThan(0);
	});

	it("has a legend for every kind of event a coach can create, holidays, pauses and today", () => {
		show();
		const legend = within(screen.getByRole("list", { name: "Legenda" }));
		for (const label of [
			"Treino com exercícios no plano",
			"Treino sem exercícios",
			"Jogo",
			"Análise de jogo",
			"Reunião com atletas",
			"Reunião com pais",
			"Testes físicos",
			"Torneio",
			"Outro",
			"Feriado",
			"Pausa",
			"Hoje",
		]) {
			expect(legend.getByText(label)).toBeInTheDocument();
		}
		expect(legend.queryByText("Recuperação")).toBeNull();
	});
});
