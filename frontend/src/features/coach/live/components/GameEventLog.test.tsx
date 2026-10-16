import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ev } from "../liveFixtures";
import type { LivePlayer } from "../livePlayers";
import { GameEventLog } from "./GameEventLog";

afterEach(cleanup);

const players: LivePlayer[] = [
	{ id: "a", name: "Ana", jerseyNumber: 7 },
	{ id: "b", name: "Rui", jerseyNumber: 9 },
];

const goal = ev({
	type: "GOAL",
	team: "US",
	outcome: "JOGADA",
	athleteId: "a",
	half: 1,
	second: 125,
	seq: 5,
});
const foul = ev({ type: "FOUL", team: "THEM", half: 2, second: 30, seq: 6 });
const sub = ev({
	type: "SUBSTITUTION",
	athleteId: "a",
	athleteInId: "b",
	half: 2,
	second: 400,
	seq: 7,
});
const clock = ev({ type: "KICKOFF" });

function show(overrides: Partial<React.ComponentProps<typeof GameEventLog>> = {}) {
	const onSave = vi.fn().mockResolvedValue(undefined);
	const onDelete = vi.fn().mockResolvedValue(undefined);
	render(
		<GameEventLog
			events={[foul, clock, goal, sub]}
			players={players}
			teamName="Iniciados A"
			opponent="Académico"
			mode="SIMPLE"
			onSave={onSave}
			onDelete={onDelete}
			{...overrides}
		/>,
	);
	return { onSave, onDelete };
}

describe("GameEventLog", () => {
	it("lists every game line in game order, without the clock", () => {
		show();
		const items = screen.getAllByRole("listitem").map((li) => li.textContent);
		expect(items[0]).toContain("1.ª 2'05 Iniciados A Golo (Jogada) · Ana");
		expect(items[1]).toContain("2.ª 0'30 Académico Falta");
		expect(items[2]).toContain("2.ª 6'40 Substituição · Ana → Rui");
		expect(items).toHaveLength(3);
	});

	it("says when there is nothing to correct", () => {
		show({ events: [clock] });
		expect(screen.getByText("Ainda não há eventos.")).toBeInTheDocument();
	});

	it("saves a corrected minute, outcome and player", async () => {
		const { onSave } = show();
		await userEvent.click(screen.getByRole("button", { name: /Editar: 1.ª 2'05/ }));
		const dialog = screen.getByRole("dialog");
		const minute = within(dialog).getByLabelText("Minuto");
		await userEvent.clear(minute);
		await userEvent.type(minute, "4");
		// A goal's selects are the half, the team, the kind of goal and the scorer.
		const [, , kind, scorer] = within(dialog).getAllByRole("combobox");
		await userEvent.selectOptions(kind as HTMLElement, "PENALTI");
		await userEvent.selectOptions(scorer as HTMLElement, "b");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({
			id: goal.id,
			half: 1,
			second: 245,
			outcome: "PENALTI",
			athleteId: "b",
			team: "US",
		});
	});

	it("can move a line to the other half and the other team", async () => {
		const { onSave } = show();
		await userEvent.click(screen.getByRole("button", { name: /Editar: 2.ª 0'30/ }));
		const dialog = screen.getByRole("dialog");
		const [half, team] = within(dialog).getAllByRole("combobox");
		await userEvent.selectOptions(half as HTMLElement, "1");
		await userEvent.selectOptions(team as HTMLElement, "US");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({
			id: foul.id,
			half: 1,
			team: "US",
			outcome: null,
		});
	});

	it("corrects both players of a substitution", async () => {
		const { onSave } = show();
		await userEvent.click(screen.getByRole("button", { name: /Editar: 2.ª 6'40/ }));
		const dialog = screen.getByRole("dialog");
		const [, leaves, enters] = within(dialog).getAllByRole("combobox");
		await userEvent.selectOptions(leaves as HTMLElement, "b");
		await userEvent.selectOptions(enters as HTMLElement, "a");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({
			athleteId: "b",
			athleteInId: "a",
			team: null,
		});
	});

	it("shows why a correction failed and keeps the dialog open", async () => {
		show({ onSave: vi.fn().mockRejectedValue(new Error("Rita está a registar este jogo.")) });
		await userEvent.click(screen.getByRole("button", { name: /Editar: 2.ª 0'30/ }));
		await userEvent.click(
			within(screen.getByRole("dialog")).getByRole("button", { name: "Guardar evento" }),
		);
		expect(await screen.findByText("Rita está a registar este jogo.")).toBeInTheDocument();
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("asks before taking a line out", async () => {
		const { onDelete } = show();
		await userEvent.click(screen.getByRole("button", { name: /Retirar: 2.ª 0'30/ }));
		expect(screen.getByText("Retirar este evento?")).toBeInTheDocument();
		expect(onDelete).not.toHaveBeenCalled();
		await userEvent.click(screen.getAllByRole("button", { name: "Retirar" }).at(-1) as HTMLElement);
		await waitFor(() => expect(onDelete).toHaveBeenCalledWith(foul.id));
	});

	it("will not save a clock beyond an hour", async () => {
		show();
		await userEvent.click(screen.getByRole("button", { name: /Editar: 2.ª 0'30/ }));
		const dialog = screen.getByRole("dialog");
		const minute = within(dialog).getByLabelText("Minuto");
		await userEvent.clear(minute);
		await userEvent.type(minute, "99");
		expect(within(dialog).getByRole("button", { name: "Guardar evento" })).toBeDisabled();
	});
});
