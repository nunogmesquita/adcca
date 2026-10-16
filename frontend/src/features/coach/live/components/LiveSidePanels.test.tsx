import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ev } from "../liveFixtures";
import type { LivePlayer } from "../livePlayers";
import { LineupSetup, OnCourtPanel, RecentEvents, SyncBadge } from "./LiveSidePanels";

afterEach(cleanup);

const p = (id: string, n: number): LivePlayer => ({ id, name: `Jogador ${id}`, jerseyNumber: n });
const squad = ["a", "b", "c", "d", "e", "f", "g"].map((id, i) => p(id, i + 1));

describe("LineupSetup", () => {
	it("needs exactly five starters", async () => {
		const onConfirm = vi.fn();
		render(<LineupSetup players={squad} onConfirm={onConfirm} />);
		const confirm = screen.getByRole("button", { name: "Confirmar titulares" });
		for (const name of ["1 · Jogador a", "2 · Jogador b", "3 · Jogador c", "4 · Jogador d"]) {
			await userEvent.click(screen.getByRole("button", { name }));
		}
		expect(confirm).toBeDisabled();
		expect(screen.getByRole("status")).toHaveTextContent("4 de 5 titulares");
		await userEvent.click(screen.getByRole("button", { name: "5 · Jogador e" }));
		expect(confirm).toBeEnabled();
		await userEvent.click(confirm);
		expect(onConfirm).toHaveBeenCalledWith(["a", "b", "c", "d", "e"]);
	});

	it("does not take a sixth starter", async () => {
		render(<LineupSetup players={squad} onConfirm={vi.fn()} />);
		for (const name of [
			"1 · Jogador a",
			"2 · Jogador b",
			"3 · Jogador c",
			"4 · Jogador d",
			"5 · Jogador e",
			"6 · Jogador f",
		]) {
			await userEvent.click(screen.getByRole("button", { name }));
		}
		expect(screen.getByRole("status")).toHaveTextContent("5 de 5 titulares");
		expect(screen.getByRole("button", { name: "6 · Jogador f" })).toHaveAttribute(
			"aria-pressed",
			"false",
		);
	});

	it("unticks a starter", async () => {
		render(<LineupSetup players={squad} onConfirm={vi.fn()} />);
		const a = screen.getByRole("button", { name: "1 · Jogador a" });
		await userEvent.click(a);
		await userEvent.click(a);
		expect(screen.getByRole("status")).toHaveTextContent("0 de 5 titulares");
	});
});

describe("OnCourtPanel", () => {
	it("lists who is on court and on the bench, and strikes through those sent off", () => {
		render(
			<OnCourtPanel
				onCourt={squad.slice(0, 5)}
				bench={[squad[5] as LivePlayer]}
				sentOff={[squad[6] as LivePlayer]}
				enabled
				onSubstitute={vi.fn()}
			/>,
		);
		expect(screen.getByText("1 · Jogador a")).toBeInTheDocument();
		expect(screen.getByText("6 · Jogador f")).toBeInTheDocument();
		expect(screen.getByText("7 · Jogador g")).toHaveClass("line-through");
	});

	it("opens the substitution, unless it is only watching", async () => {
		const onSubstitute = vi.fn();
		render(
			<OnCourtPanel
				onCourt={squad.slice(0, 5)}
				bench={[]}
				sentOff={[]}
				enabled
				onSubstitute={onSubstitute}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Substituição" }));
		expect(onSubstitute).toHaveBeenCalled();
		cleanup();
		render(
			<OnCourtPanel
				onCourt={squad.slice(0, 5)}
				bench={[]}
				sentOff={[]}
				enabled={false}
				onSubstitute={onSubstitute}
			/>,
		);
		expect(screen.getByRole("button", { name: "Substituição" })).toBeDisabled();
	});
});

describe("SyncBadge", () => {
	it("says whether the game has reached the server", () => {
		const { rerender } = render(<SyncBadge state="synced" pending={0} />);
		expect(screen.getByText("Sincronizado")).toBeInTheDocument();
		rerender(<SyncBadge state="offline" pending={3} />);
		expect(screen.getByText("Sem ligação: 3 por enviar")).toBeInTheDocument();
		rerender(<SyncBadge state="lock_lost" pending={1} />);
		expect(screen.getByText("Outro dispositivo assumiu o registo")).toBeInTheDocument();
	});
});

describe("RecentEvents", () => {
	const log = [
		ev({ type: "KICKOFF" }),
		ev({ type: "GOAL", team: "US", outcome: "JOGADA", athleteId: "a", second: 125, seq: 5 }),
		ev({ type: "FOUL", team: "THEM", second: 300, seq: 6 }),
		ev({ type: "SUBSTITUTION", team: null, athleteId: "a", athleteInId: "f", second: 400, seq: 7 }),
	];

	it("lists the latest first, with minute, team, event, outcome and players, and no clock lines", () => {
		render(
			<RecentEvents
				events={log}
				players={squad}
				teamName="Iniciados A"
				opponent="Académico"
				enabled
				onUndo={vi.fn()}
			/>,
		);
		const items = screen.getAllByRole("listitem").map((li) => li.textContent);
		expect(items).toEqual([
			"6' Substituição · Jogador a → Jogador f",
			"5' Académico Falta",
			"2' Iniciados A Golo (Jogada) · Jogador a",
		]);
		expect(screen.getByText("3 eventos")).toBeInTheDocument();
	});

	it("undoes the last, unless nothing was recorded or it is only watching", async () => {
		const onUndo = vi.fn();
		render(
			<RecentEvents
				events={log}
				players={squad}
				teamName="A"
				opponent="B"
				enabled
				onUndo={onUndo}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
		expect(onUndo).toHaveBeenCalled();
		cleanup();
		render(
			<RecentEvents
				events={[]}
				players={squad}
				teamName="A"
				opponent="B"
				enabled
				onUndo={onUndo}
			/>,
		);
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeDisabled();
		cleanup();
		render(
			<RecentEvents
				events={log}
				players={squad}
				teamName="A"
				opponent="B"
				enabled={false}
				onUndo={onUndo}
			/>,
		);
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeDisabled();
	});
});
