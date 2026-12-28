import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameInjuryOffer } from "./GameInjuryOffer";

afterEach(cleanup);

const hurt = [
	{ athleteId: "a", name: "Rui", minute: 32 },
	{ athleteId: "b", name: "Tó", minute: 40 },
];

describe("GameInjuryOffer", () => {
	it("offers each hurt player in turn, and records them injured since the game's day", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		const onDone = vi.fn();
		render(<GameInjuryOffer hurt={hurt} day="2026-12-20" onSave={onSave} onDone={onDone} />);
		expect(screen.getByText(/Rui lesionou-se aos 32'/)).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Mais tarde" }));
		expect(onSave).not.toHaveBeenCalled();
		expect(screen.getByText(/Tó lesionou-se aos 40'/)).toBeTruthy();
		await userEvent.type(screen.getByLabelText("Nota (opcional)"), "Joelho");
		await userEvent.click(screen.getByRole("button", { name: "Registar lesão" }));
		expect(onSave).toHaveBeenCalledWith("b", {
			injured: true,
			note: "Joelho",
			startedOn: "2026-12-20",
		});
		expect(onDone).toHaveBeenCalled();
	});

	it("stays on the player, with the reason, when it can't be saved", async () => {
		const onDone = vi.fn();
		const onSave = vi.fn().mockRejectedValue(new Error("Sem ligação"));
		render(<GameInjuryOffer hurt={hurt} day="2026-12-20" onSave={onSave} onDone={onDone} />);
		await userEvent.click(screen.getByRole("button", { name: "Registar lesão" }));
		expect(await screen.findByText("Sem ligação")).toBeTruthy();
		expect(screen.getByText(/Rui lesionou-se/)).toBeTruthy();
	});
});
