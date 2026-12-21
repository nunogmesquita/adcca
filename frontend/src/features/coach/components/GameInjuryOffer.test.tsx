import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameInjuryOffer } from "./GameInjuryOffer";

afterEach(cleanup);

describe("GameInjuryOffer", () => {
	it("offers each hurt player in turn, with the game's day and minute filled in", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		const onDone = vi.fn();
		render(
			<GameInjuryOffer
				hurt={[
					{ athleteId: "a", name: "Rui", minute: 32 },
					{ athleteId: "b", name: "Tó", minute: 40 },
				]}
				day="2026-12-20"
				onSave={onSave}
				onDone={onDone}
			/>,
		);
		expect(screen.getByText(/Rui lesionou-se aos 32'/)).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Mais tarde" }));
		expect(screen.getByText(/Tó lesionou-se aos 40'/)).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Registar lesão" }));
		expect((screen.getByDisplayValue("40") as HTMLInputElement).value).toBe("40");
		expect(screen.getByDisplayValue("2026-12-20")).toBeTruthy();
		expect(onDone).not.toHaveBeenCalled();
	});
});
