import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LivePlayer } from "../live/livePlayers";
import { GameEffortPanel } from "./GameEffortPanel";

afterEach(cleanup);

const ana: LivePlayer = { id: "a", name: "Ana", jerseyNumber: 7 };
const rui: LivePlayer = { id: "r", name: "Rui", jerseyNumber: 9 };
const players = [
	{ player: ana, seconds: 1800 },
	{ player: rui, seconds: 0 },
];

function show(
	efforts = [{ athleteId: "a", rpe: 6 }],
	onSave = vi.fn().mockResolvedValue(undefined),
	withoutConsent: string[] = [],
) {
	render(
		<GameEffortPanel
			players={players}
			efforts={efforts}
			withoutConsent={withoutConsent}
			onSave={onSave}
		/>,
	);
	return onSave;
}

describe("GameEffortPanel", () => {
	it("asks for no effort from a player without consent", () => {
		show([], undefined, ["r"]);
		expect(screen.queryByRole("combobox", { name: "Esforço: Rui" })).toBeNull();
		expect(screen.getByRole("combobox", { name: "Esforço: Ana" })).toBeInTheDocument();
		expect(screen.getByText("Sem autorização")).toBeInTheDocument();
	});

	it("shows each player's minutes and starts from the saved effort", () => {
		show();
		expect(screen.getByRole("combobox", { name: "Esforço: Ana" })).toHaveValue("6");
		expect(screen.getByRole("combobox", { name: "Esforço: Rui" })).toHaveValue("");
		expect(screen.getByText("30")).toBeInTheDocument();
	});

	it("works out the load as effort times minutes played", async () => {
		show([]);
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Esforço: Ana" }), "7");
		expect(screen.getByText("210")).toBeInTheDocument();
	});

	it("gives no load to a player who did not play", async () => {
		show([]);
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Esforço: Rui" }), "9");
		const cells = (
			screen.getByRole("rowheader", { name: /Rui/ }).closest("tr") as HTMLElement
		).querySelectorAll("td");
		expect(cells[2]?.textContent).toBe("");
	});

	it("saves only the efforts that were given", async () => {
		const onSave = show([]);
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Esforço: Ana" }), "8");
		await userEvent.click(screen.getByRole("button", { name: "Guardar esforço" }));
		expect(onSave).toHaveBeenCalledWith([{ athleteId: "a", rpe: 8, minutes: 30 }]);
		expect(await screen.findByText("Esforço guardado")).toBeInTheDocument();
	});

	it("sends no minutes for a player who did not play", async () => {
		const onSave = show([]);
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Esforço: Rui" }), "4");
		await userEvent.click(screen.getByRole("button", { name: "Guardar esforço" }));
		expect(onSave).toHaveBeenCalledWith([{ athleteId: "r", rpe: 4, minutes: null }]);
	});

	it("can clear an effort", async () => {
		const onSave = show();
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Esforço: Ana" }), "");
		await userEvent.click(screen.getByRole("button", { name: "Guardar esforço" }));
		expect(onSave).toHaveBeenCalledWith([]);
	});

	it("shows why saving failed", async () => {
		show([], vi.fn().mockRejectedValue(new Error("O esforço vai de 0 a 10")));
		await userEvent.click(screen.getByRole("button", { name: "Guardar esforço" }));
		await waitFor(() => expect(screen.getByText("O esforço vai de 0 a 10")).toBeInTheDocument());
	});

	it("lets the coach type the minutes of a game not recorded live, from the game's length", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(
			<GameEffortPanel
				players={players}
				efforts={[{ athleteId: "a", rpe: 6, minutes: 40 }]}
				withoutConsent={[]}
				onSave={onSave}
				typedMinutes={90}
			/>,
		);
		expect(screen.getByRole("textbox", { name: "Minutos: Ana" })).toHaveValue("40");
		const rui = screen.getByRole("textbox", { name: "Minutos: Rui" });
		expect(rui).toHaveValue("90");
		await userEvent.clear(rui);
		await userEvent.type(rui, "0");
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Esforço: Rui" }), "3");
		expect(screen.getByText("240")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Guardar esforço" }));
		expect(onSave).toHaveBeenCalledWith([
			{ athleteId: "a", rpe: 6, minutes: 40 },
			{ athleteId: "r", rpe: 3, minutes: 0 },
		]);
	});
});
