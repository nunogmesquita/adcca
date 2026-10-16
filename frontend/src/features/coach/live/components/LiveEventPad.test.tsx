import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Team } from "../liveGame";
import type { LivePlayer } from "../livePlayers";
import { LiveEventPad } from "./LiveEventPad";

afterEach(cleanup);

const court: LivePlayer[] = [
	{ id: "a", name: "Ana", jerseyNumber: 7 },
	{ id: "b", name: "Rui", jerseyNumber: 9 },
];

function show(overrides: Partial<React.ComponentProps<typeof LiveEventPad>> = {}) {
	const onRecord = vi.fn();
	render(
		<LiveEventPad
			teamName="Iniciados A"
			opponent="Académico"
			mode="SIMPLE"
			recordPlayers
			onCourt={court}
			timeoutUsed={() => false}
			gkAdvancedActive={() => false}
			enabled
			onRecord={onRecord}
			{...overrides}
		/>,
	);
	return onRecord;
}

const pickTeam = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const tap = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("LiveEventPad", () => {
	it("asks to pick a team before an event", async () => {
		const onRecord = show();
		await tap("Falta");
		expect(screen.getByRole("status")).toHaveTextContent("Escolha primeiro a equipa");
		expect(onRecord).not.toHaveBeenCalled();
	});

	it("records an opponent's foul straight away, with no player to name", async () => {
		const onRecord = show();
		await pickTeam("Académico");
		await tap("Falta");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "FOUL", team: "THEM", outcome: null, athleteId: null },
		]);
	});

	it("asks which of our players committed a foul, then records it", async () => {
		const onRecord = show();
		await pickTeam("Iniciados A");
		await tap("Falta");
		await tap("9 · Rui");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "FOUL", team: "US", outcome: null, athleteId: "b" },
		]);
	});

	it("records a foul without a player when the coach skips it", async () => {
		const onRecord = show();
		await pickTeam("Iniciados A");
		await tap("Falta");
		await tap("Sem jogador");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "FOUL", team: "US", outcome: null, athleteId: null },
		]);
	});

	it("asks the kind of goal, then who scored", async () => {
		const onRecord = show();
		await pickTeam("Iniciados A");
		await tap("Golo");
		await tap("Bola parada");
		await tap("7 · Ana");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "GOAL", team: "US", outcome: "BOLA_PARADA", athleteId: "a" },
		]);
	});

	it("does not ask for a player on an own goal", async () => {
		const onRecord = show();
		await pickTeam("Iniciados A");
		await tap("Golo");
		await tap("Autogolo");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "GOAL", team: "US", outcome: "AUTOGOLO", athleteId: null },
		]);
	});

	it("does not ask for players for the opponent, or when players are not recorded", async () => {
		const onRecord = show();
		await pickTeam("Académico");
		await tap("Golo");
		await tap("Jogada");
		expect(onRecord).toHaveBeenLastCalledWith([
			{ type: "GOAL", team: "THEM", outcome: "JOGADA", athleteId: null },
		]);
		cleanup();
		const noPlayers = show({ recordPlayers: false });
		await pickTeam("Iniciados A");
		await tap("Falta");
		expect(noPlayers).toHaveBeenCalledWith([
			{ type: "FOUL", team: "US", outcome: null, athleteId: null },
		]);
	});

	it("starts again with no team chosen after recording", async () => {
		show();
		await pickTeam("Académico");
		await tap("Canto");
		await tap("Direito");
		expect(screen.getByRole("button", { name: "Académico" })).toHaveAttribute(
			"aria-pressed",
			"false",
		);
	});

	it("blocks a second timeout for the same team in a half", async () => {
		const timeoutUsed = vi.fn((team: Team) => team === "US");
		const onRecord = show({ timeoutUsed });
		await pickTeam("Iniciados A");
		await tap("Timeout");
		expect(screen.getByRole("status")).toHaveTextContent(
			"Iniciados A já pediu o timeout desta parte.",
		);
		expect(onRecord).not.toHaveBeenCalled();
		await pickTeam("Académico");
		await tap("Timeout");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "TIMEOUT", team: "THEM", outcome: null, athleteId: null },
		]);
	});

	it("offers only enquadrado and fora for shots in simple mode, and more in advanced", async () => {
		show();
		await pickTeam("Académico");
		await tap("Remate");
		expect(screen.getByRole("button", { name: "Enquadrado" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Poste" })).not.toBeInTheDocument();
		cleanup();
		show({ mode: "ADVANCED" });
		await pickTeam("Académico");
		await tap("Remate");
		for (const name of ["Poste", "Defesa do GR", "Bloqueado"]) {
			expect(screen.getByRole("button", { name })).toBeInTheDocument();
		}
	});

	it("has transitions and the advanced goalkeeper only in advanced mode", async () => {
		show();
		expect(screen.queryByRole("button", { name: "Transição" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /GR avançado/ })).not.toBeInTheDocument();
		cleanup();
		const onRecord = show({ mode: "ADVANCED" });
		await pickTeam("Iniciados A");
		await tap("GR avançado (5x4)");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "GK_ADVANCED_START", team: "US", outcome: null, athleteId: null },
		]);
		await pickTeam("Iniciados A");
		await tap("Transição");
		await tap("2x1 + GR");
		expect(onRecord).toHaveBeenLastCalledWith([
			{ type: "TRANSITION", team: "US", outcome: "2X1", athleteId: null },
		]);
	});

	it("turns the goalkeeper button into its end once it is on", async () => {
		const onRecord = show({ mode: "ADVANCED", gkAdvancedActive: (team) => team === "US" });
		await pickTeam("Iniciados A");
		await tap("Fim do GR avançado");
		expect(onRecord).toHaveBeenCalledWith([
			{ type: "GK_ADVANCED_END", team: "US", outcome: null, athleteId: null },
		]);
	});

	it("is disabled on a device that is only watching", () => {
		show({ enabled: false });
		expect(screen.getByRole("button", { name: "Golo" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Iniciados A" })).toBeDisabled();
	});
});
