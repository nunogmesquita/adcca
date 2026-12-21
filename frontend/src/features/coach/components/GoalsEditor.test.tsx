import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveEvent } from "../live/liveGame";
import type { LivePlayer } from "../live/livePlayers";
import { GoalsEditor } from "./GoalsEditor";

afterEach(cleanup);

const ana = { id: "a", name: "Ana Silva", jerseyNumber: 7 } as LivePlayer;
const goal = {
	id: "g1",
	half: 2,
	second: 200,
	seq: 1,
	team: "US",
	type: "GOAL",
	outcome: "JOGADA",
	athleteId: "a",
	athleteInId: null,
	details: null,
	recordedAt: "2026-12-20T15:00:00Z",
} as LiveEvent;

describe("GoalsEditor", () => {
	it("lists the goals to take one off, and puts one in with half and minute", async () => {
		const onAdd = vi.fn().mockResolvedValue(undefined);
		const onDelete = vi.fn().mockResolvedValue(undefined);
		render(
			<GoalsEditor
				events={[goal]}
				players={[ana]}
				teamName="ADCCA"
				opponent="Rivais"
				halfMinutes={25}
				recordPlayers
				onAdd={onAdd}
				onDelete={onDelete}
			/>,
		);
		fireEvent.click(screen.getByRole("button", { name: /^Retirar o golo 2\.ª 03:20 · ADCCA/ }));
		await waitFor(() => expect(onDelete).toHaveBeenCalledWith("g1"));

		fireEvent.click(screen.getByRole("button", { name: "Adicionar golo" }));
		fireEvent.click(screen.getByRole("radio", { name: "Rivais" }));
		fireEvent.click(screen.getByRole("radio", { name: "2.ª parte" }));
		fireEvent.change(screen.getByLabelText("Minuto"), { target: { value: "12" } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar golo" }));
		await waitFor(() =>
			expect(onAdd).toHaveBeenCalledWith(
				expect.objectContaining({
					type: "GOAL",
					team: "THEM",
					half: 2,
					second: 720,
					athleteId: null,
				}),
			),
		);
	});
});
