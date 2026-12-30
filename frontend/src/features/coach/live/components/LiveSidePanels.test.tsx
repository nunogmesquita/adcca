import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ev } from "../liveFixtures";
import type { LivePlayer } from "../livePlayers";
import { LineupSetup, RecentEvents, SyncBadge } from "./LiveSidePanels";

afterEach(cleanup);

const p = (id: string, n: number): LivePlayer => ({ id, name: `Jogador ${id}`, jerseyNumber: n });
const squad = ["a", "b", "c", "d", "e", "f", "g"].map((id, i) => p(id, i + 1));
const pick = async (...names: string[]) => {
	for (const name of names) await userEvent.click(screen.getByRole("button", { name }));
};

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
		// None of them plays in goal on their record: the coach says who does.
		expect(await screen.findByRole("dialog")).toHaveTextContent("Quem joga à baliza neste jogo?");
		await userEvent.click(screen.getByRole("button", { name: "3 · Jogador c" }));
		expect(onConfirm).toHaveBeenCalledWith(["c", "a", "b", "d", "e"]);
	});

	it("shows a starter picked in navy, and changes only the others under the mouse", async () => {
		render(<LineupSetup players={squad} onConfirm={vi.fn()} />);
		await pick("1 · Jogador a");

		const picked = screen.getByRole("button", { name: "1 · Jogador a" });
		expect(picked).toHaveClass("bg-navy-fill", "text-on-navy-fill");
		expect(picked).not.toHaveClass("bg-surface");
		expect(picked.className).not.toContain("hover:");
		expect(screen.getByRole("button", { name: "2 · Jogador b" })).toHaveClass(
			"hover:bg-surface-dim",
		);
	});

	it("puts the one goalkeeper of the five in goal without asking", async () => {
		const onConfirm = vi.fn();
		const withKeeper = squad.map((x) => (x.id === "d" ? { ...x, position: "GR" as const } : x));
		render(<LineupSetup players={withKeeper} onConfirm={onConfirm} />);
		await pick("1 · Jogador a", "2 · Jogador b", "3 · Jogador c", "4 · Jogador d", "5 · Jogador e");
		await userEvent.click(screen.getByRole("button", { name: "Confirmar titulares" }));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(onConfirm).toHaveBeenCalledWith(["d", "a", "b", "c", "e"]);
	});

	it("asks which goalkeeper plays when two are among the five", async () => {
		const onConfirm = vi.fn();
		const twoKeepers = squad.map((x) =>
			x.id === "a" || x.id === "e" ? { ...x, position: "GR" as const } : x,
		);
		render(<LineupSetup players={twoKeepers} onConfirm={onConfirm} />);
		await pick("1 · Jogador a", "2 · Jogador b", "3 · Jogador c", "4 · Jogador d", "5 · Jogador e");
		await userEvent.click(screen.getByRole("button", { name: "Confirmar titulares" }));
		await userEvent.click(
			within(await screen.findByRole("dialog")).getByRole("button", { name: "5 · Jogador e" }),
		);
		expect(onConfirm).toHaveBeenCalledWith(["e", "a", "b", "c", "d"]);
	});

	it("says who is recording elsewhere instead of the count", () => {
		render(
			<LineupSetup
				players={squad}
				onConfirm={vi.fn()}
				disabled
				blockedReason="Rui está a registar"
			/>,
		);
		expect(screen.getByRole("status")).toHaveTextContent("Rui está a registar");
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

describe("SyncBadge", () => {
	it("says whether the game has reached the server", () => {
		const { rerender } = render(<SyncBadge state="synced" pending={0} />);
		expect(screen.getByText("Sincronizado")).toBeInTheDocument();
		rerender(<SyncBadge state="offline" pending={3} />);
		expect(screen.getByText("Sem rede, 3 por enviar")).toBeInTheDocument();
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
		// The line's words, after the faces of the players it names.
		const items = screen.getAllByRole("listitem").map((li) => li.lastElementChild?.textContent);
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
