import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { CoachTodo } from "@/api/coachPhysical";
import { CoachTodos } from "./CoachTodos";

afterEach(cleanup);

const todo = (over: Partial<CoachTodo>): CoachTodo => ({
	type: "ATTENDANCE_MISSING",
	teamId: "t1",
	teamName: "Iniciados A",
	eventId: "e1",
	athleteId: null,
	athleteName: null,
	date: "2026-10-13",
	detail: null,
	...over,
});

const show = (todos: CoachTodo[] | null, error: string | null = null) =>
	render(
		<MemoryRouter>
			<CoachTodos todos={todos} error={error} />
		</MemoryRouter>,
	);

describe("CoachTodos", () => {
	it("lists what needs doing, each leading to where it is done", () => {
		show([
			todo({}),
			todo({
				type: "INJURY_OPEN",
				eventId: null,
				athleteId: "a1",
				athleteName: "Ana",
				date: "2026-10-10",
			}),
		]);
		expect(
			screen.getByRole("link", { name: /Falta registar as presenças do treino de 13\/10\/2026/ }),
		).toHaveAttribute("href", "/treinador/equipas/t1/presencas/e1");
		expect(
			screen.getByRole("link", { name: /Ana \(Iniciados A\) está lesionado/ }),
		).toHaveAttribute("href", "/treinador/atletas/a1/fisico");
	});

	it("leaves the licence and profile to their own notices", () => {
		show([
			todo({ type: "LICENCE_EXPIRING", teamId: null, eventId: null, detail: "TPTD" }),
			todo({ type: "PROFILE_INCOMPLETE" }),
		]);
		expect(screen.getByText("Está tudo em dia.")).toBeInTheDocument();
	});

	it("says all is well when there is nothing", () => {
		show([]);
		expect(screen.getByText("Está tudo em dia.")).toBeInTheDocument();
	});

	it("shows nothing while loading, and the error when it failed", () => {
		const { container } = show(null);
		expect(container).toBeEmptyDOMElement();
		cleanup();
		show(null, "Não foi possível carregar a lista.");
		expect(screen.getByText("Não foi possível carregar a lista.")).toBeInTheDocument();
	});
});
