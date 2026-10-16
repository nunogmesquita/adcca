import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveScoreboard } from "./LiveScoreboard";

afterEach(cleanup);

function show(overrides: Partial<React.ComponentProps<typeof LiveScoreboard>> = {}) {
	const handlers = {
		onKickoff: vi.fn(),
		onPause: vi.fn(),
		onResume: vi.fn(),
		onEndHalf: vi.fn(),
		onSecondHalf: vi.fn(),
		onFinish: vi.fn(),
	};
	render(
		<LiveScoreboard
			teamName="Iniciados A"
			opponent="Académico"
			score={{ us: 3, them: 1 }}
			half={1}
			phase="running"
			seconds={125}
			halfMinutes={25}
			penalties={[]}
			fouls={{ us: 2, them: 4 }}
			noWall={{ us: false, them: false }}
			canControl
			{...handlers}
			{...overrides}
		/>,
	);
	return handlers;
}

describe("LiveScoreboard", () => {
	it("shows the score, the clock, the half and the fouls", () => {
		show();
		expect(screen.getByLabelText("3 - 1")).toBeInTheDocument();
		expect(screen.getByRole("timer")).toHaveTextContent("02:05");
		expect(screen.getByText("1.ª parte")).toBeInTheDocument();
		expect(screen.getByText("Faltas Iniciados A: 2")).toBeInTheDocument();
		expect(screen.getByText("Faltas Académico: 4")).toBeInTheDocument();
	});

	it("starts the game before kickoff", async () => {
		const { onKickoff } = show({ phase: "not_started", seconds: 0 });
		await userEvent.click(screen.getByRole("button", { name: "Iniciar jogo" }));
		expect(onKickoff).toHaveBeenCalled();
	});

	it("pauses and ends the first half while running", async () => {
		const { onPause, onEndHalf } = show();
		await userEvent.click(screen.getByRole("button", { name: "Pausa" }));
		await userEvent.click(screen.getByRole("button", { name: "Fim da parte" }));
		expect(onPause).toHaveBeenCalled();
		expect(onEndHalf).toHaveBeenCalled();
	});

	it("resumes after a pause", async () => {
		const { onResume } = show({ phase: "paused" });
		await userEvent.click(screen.getByRole("button", { name: "Retomar" }));
		expect(onResume).toHaveBeenCalled();
	});

	it("offers the second half at half time", async () => {
		const { onSecondHalf } = show({ phase: "half_time", seconds: 1500 });
		expect(screen.getByText("Intervalo")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Iniciar 2.ª parte" }));
		expect(onSecondHalf).toHaveBeenCalled();
	});

	it("ends the game from the second half", async () => {
		const { onFinish } = show({ half: 2 });
		expect(screen.queryByRole("button", { name: "Fim da parte" })).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Terminar jogo" }));
		expect(onFinish).toHaveBeenCalled();
	});

	it("has no controls once the game is over", () => {
		show({ phase: "finished" });
		expect(screen.getByText("Jogo terminado")).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("disables the controls on a device that is only watching", () => {
		show({ canControl: false });
		expect(screen.getByRole("button", { name: "Pausa" })).toBeDisabled();
	});

	it("warns when a team is on five fouls: the next is a free kick without a wall", () => {
		show({ fouls: { us: 5, them: 1 }, noWall: { us: true, them: false } });
		expect(screen.getByRole("status")).toHaveTextContent(
			"Iniciados A chegou às 5 faltas: a próxima é livre direto, sem barreira.",
		);
	});

	it("shows who is playing short and for how long", () => {
		show({
			penalties: [
				{ team: "US", secondsLeft: 61.2 },
				{ team: "THEM", secondsLeft: 30 },
			],
		});
		expect(screen.getByText("Iniciados A em inferioridade: 01:02")).toBeInTheDocument();
		expect(screen.getByText("Académico em inferioridade: 00:30")).toBeInTheDocument();
	});
});
