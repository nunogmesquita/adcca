import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ObserverPanel } from "./ObserverPanel";

afterEach(cleanup);

const tap = (name: string) => userEvent.click(screen.getByRole("button", { name }));

function show() {
	const onRecord = vi.fn();
	render(
		<ObserverPanel
			onCourt={[{ id: "a", name: "Rui", jerseyNumber: 4 }]}
			enabled
			onRecord={onRecord}
		/>,
	);
	return onRecord;
}

describe("ObserverPanel", () => {
	it("records a possession in six taps and starts the next", async () => {
		const onRecord = show();
		await tap("Interceção");
		await tap("Zona 2");
		await tap("Contra-ataque");
		await tap("Remate fora");
		await tap("Zona 11");
		await tap("4 · Rui");
		const lines = onRecord.mock.calls[0]?.[0];
		expect(lines[0]).toMatchObject({
			type: "POSSESSION",
			outcome: "REMATE_FORA",
			athleteId: "a",
			details: { origin: "INTERCECAO", zone: 2, moment: "CONTRA_ATAQUE", endZone: 11 },
		});
		expect(lines[1]).toMatchObject({ type: "SHOT", outcome: "FORA" });
		expect(screen.getByText("Como começou a posse?")).toBeTruthy();
	});

	it("records a recovery from its zone at any point", async () => {
		const onRecord = show();
		await tap("Recuperação");
		await tap("Zona 5");
		expect(onRecord).toHaveBeenCalledWith([{ type: "RECOVERY", team: "US", details: { zone: 5 } }]);
	});

	it("records a set piece with how it ended", async () => {
		const onRecord = show();
		await tap("Bola parada");
		await tap("Livre");
		await tap("Remate ou golo");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "SET_PIECE", team: "US", outcome: "LIVRE", details: { success: true } },
		]);
	});
});
