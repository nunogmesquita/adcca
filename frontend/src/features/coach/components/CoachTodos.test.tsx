import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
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

	it("leaves the profile to its own notice", () => {
		show([todo({ type: "PROFILE_INCOMPLETE" })]);
		expect(screen.getByText("Tudo em dia.")).toBeInTheDocument();
	});

	it("says all is well when there is nothing", () => {
		show([]);
		expect(screen.getByText("Tudo em dia.")).toBeInTheDocument();
	});

	it("shows nothing while loading, and the error when it failed", () => {
		const { container } = show(null);
		expect(container).toBeEmptyDOMElement();
		cleanup();
		show(null, "Não foi possível carregar a lista.");
		expect(screen.getByText("Não foi possível carregar a lista.")).toBeInTheDocument();
	});

	it("puts a game left open and an injury to record first, and lets the injury go unrecorded", async () => {
		const onWaive = vi.fn();
		const hurt = todo({
			type: "INJURY_TO_RECORD",
			eventId: "g1",
			athleteId: "a1",
			athleteName: "Ana",
			detail: "Rivais",
		});
		render(
			<MemoryRouter>
				<CoachTodos
					todos={[
						todo({ type: "CALLUP_MISSING", eventId: "g2", detail: "Vizinhos" }),
						hurt,
						todo({ type: "GAME_STILL_LIVE", eventId: "g3", detail: "Longe" }),
					]}
					error={null}
					onWaive={onWaive}
				/>
			</MemoryRouter>,
		);
		const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
		expect(links).toEqual([
			"/treinador/equipas/t1/jogos/g3/ao-vivo",
			"/treinador/atletas/a1/fisico",
			"/treinador/equipas/t1/jogos/g2/convocatoria",
		]);
		expect(screen.getByText("Lesão no jogo vs Rivais por registar: Ana")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Não registar a lesão de Ana" }));
		expect(onWaive).toHaveBeenCalledWith(hurt);
	});

	it("ends a game left running straight from its alert", async () => {
		const onFinishGame = vi.fn();
		const open = todo({ type: "GAME_STILL_LIVE", eventId: "g3", detail: "FC Marinhas" });
		render(
			<MemoryRouter>
				<CoachTodos todos={[open]} error={null} onFinishGame={onFinishGame} />
			</MemoryRouter>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Terminar o jogo vs FC Marinhas" }));
		expect(onFinishGame).toHaveBeenCalledWith(open);
	});
});
