import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BancoBar } from "./BancoBar";

afterEach(cleanup);

function show(ourFouls = 0, injuries = false) {
	const onRecord = vi.fn();
	render(
		<BancoBar
			teamName="Iniciados A"
			opponent="GD Vilar"
			onCourt={[{ id: "a", name: "Rui", jerseyNumber: 4 }]}
			bench={[{ id: "b", name: "Tó", jerseyNumber: 9 }]}
			injuries={injuries}
			enabled
			onRecord={onRecord}
			timeoutUsed={(team) => team === "THEM"}
			gkAdvancedActive={() => false}
			ourFouls={ourFouls}
		/>,
	);
	return onRecord;
}

const tap = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("BancoBar", () => {
	it("records who got hurt, on court or on the bench, beside the cards", async () => {
		const onRecord = show(0, true);
		await tap("Cartão");
		await tap("Iniciados A");
		await tap("Lesão");
		await tap("9 · Tó");
		expect(onRecord).toHaveBeenLastCalledWith([{ type: "INJURY", athleteId: "b" }]);
	});

	it("asks who scored our goal and how it came, or an own goal", async () => {
		const onRecord = show();
		await tap("Golo nosso");
		await tap("4 · Rui");
		expect(onRecord).not.toHaveBeenCalled();
		// Our player scored, so it was not an own goal.
		expect(screen.queryByRole("button", { name: "Autogolo" })).toBeNull();
		await tap("Contra-ataque");
		expect(onRecord).toHaveBeenLastCalledWith([
			{ type: "GOAL", team: "US", athleteId: "a", outcome: "CONTRA_ATAQUE" },
		]);
		await tap("Golo nosso");
		await tap("Autogolo");
		expect(onRecord).toHaveBeenLastCalledWith([{ type: "GOAL", team: "US", outcome: "AUTOGOLO" }]);
	});

	it("leaves the scorer and the type for later", async () => {
		const onRecord = show();
		await tap("Golo nosso");
		await tap("Sem marcador");
		await tap("Depois");
		expect(onRecord).toHaveBeenLastCalledWith([{ type: "GOAL", team: "US" }]);
	});

	it("keeps timeouts, transitions, keeper throws and the 5x4 on the bar", async () => {
		const onRecord = show();
		await tap("Timeout");
		await tap("GD Vilar");
		expect(onRecord).not.toHaveBeenCalled();
		expect(screen.getByRole("status")).toHaveTextContent(
			"GD Vilar já pediu o timeout desta parte.",
		);
		await tap("Transição");
		await tap("Iniciados A");
		await tap("2x1 + GR");
		expect(onRecord).toHaveBeenLastCalledWith([{ type: "TRANSITION", team: "US", outcome: "2X1" }]);
		await tap("GR avançado (5x4)");
		await tap("Iniciados A");
		expect(onRecord).toHaveBeenLastCalledWith([{ type: "GK_ADVANCED_START", team: "US" }]);
		await tap("Reposição GR");
		await tap("GD Vilar");
		expect(onRecord).toHaveBeenLastCalledWith([{ type: "GK_THROW", team: "THEM" }]);
	});

	it("counts our fouls of the half on the button: amber one short of five, red from five", () => {
		show(3);
		expect(screen.getByRole("button", { name: "Faltas 3/5" }).className).toContain("bg-surface");
		cleanup();
		show(4);
		expect(screen.getByRole("button", { name: "Faltas 4/5" }).className).toContain(
			"bg-status-warning-bg",
		);
		cleanup();
		show(6);
		expect(screen.getByRole("button", { name: "Faltas 6/5" }).className).toContain(
			"bg-status-danger-bg",
		);
	});

	it("asks how their goal came, own goals too", async () => {
		const onRecord = show();
		await tap("Golo deles");
		await tap("Autogolo");
		expect(onRecord).toHaveBeenLastCalledWith([
			{ type: "GOAL", team: "THEM", outcome: "AUTOGOLO" },
		]);
		await tap("Golo deles");
		await tap("Depois");
		expect(onRecord).toHaveBeenLastCalledWith([{ type: "GOAL", team: "THEM" }]);
	});

	it("asks for the shooter on our shots", async () => {
		const onRecord = show();
		await tap("Remate");
		await tap("Iniciados A");
		await tap("Enquadrado");
		await tap("4 · Rui");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "SHOT", team: "US", outcome: "ENQUADRADO", athleteId: "a" },
		]);
	});

	it("keeps corners as corners and the other set pieces apart", async () => {
		const onRecord = show();
		await tap("Bola parada");
		await tap("GD Vilar");
		await tap("Livre");
		expect(onRecord).toHaveBeenCalledWith([{ type: "SET_PIECE", team: "THEM", outcome: "LIVRE" }]);
	});

	it("asks only team and colour for their cards", async () => {
		const onRecord = show();
		await tap("Cartão");
		await tap("GD Vilar");
		await tap("Cartão amarelo");
		expect(onRecord).toHaveBeenCalledWith([{ type: "YELLOW", team: "THEM" }]);
	});
});
