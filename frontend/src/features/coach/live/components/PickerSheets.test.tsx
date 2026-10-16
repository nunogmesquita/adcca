import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LivePlayer } from "../livePlayers";
import { OutcomeSheet, PlayerPickerSheet, SubstitutionSheet } from "./PickerSheets";

afterEach(cleanup);

const p = (id: string, n: number | null): LivePlayer => ({
	id,
	name: `Jogador ${id}`,
	jerseyNumber: n,
});

describe("OutcomeSheet", () => {
	it("offers each outcome and reports the one tapped", async () => {
		const onPick = vi.fn();
		render(
			<OutcomeSheet
				title="Golo"
				options={[
					{ value: "JOGADA", label: "Jogada" },
					{ value: "PENALTI", label: "Penálti" },
				]}
				onPick={onPick}
				onCancel={vi.fn()}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Penálti" }));
		expect(onPick).toHaveBeenCalledWith("PENALTI");
	});

	it("can be cancelled", async () => {
		const onCancel = vi.fn();
		render(<OutcomeSheet title="Golo" options={[]} onPick={vi.fn()} onCancel={onCancel} />);
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(onCancel).toHaveBeenCalled();
	});
});

describe("PlayerPickerSheet", () => {
	it("lists players with their number and reports the one tapped", async () => {
		const onPick = vi.fn();
		render(
			<PlayerPickerSheet
				title="Qual jogador?"
				players={[p("a", 7), p("b", null)]}
				onPick={onPick}
				onCancel={vi.fn()}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "7 · Jogador a" }));
		expect(onPick).toHaveBeenCalledWith("a");
		expect(screen.getByRole("button", { name: "Jogador b" })).toBeInTheDocument();
	});

	it("lets the coach carry on without naming anyone when allowed", async () => {
		const onSkip = vi.fn();
		render(
			<PlayerPickerSheet
				title="x"
				players={[p("a", 1)]}
				onPick={vi.fn()}
				onCancel={vi.fn()}
				skipLabel="Sem jogador"
				onSkip={onSkip}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Sem jogador" }));
		expect(onSkip).toHaveBeenCalled();
	});

	it("has no skip button unless asked", () => {
		render(
			<PlayerPickerSheet title="x" players={[p("a", 1)]} onPick={vi.fn()} onCancel={vi.fn()} />,
		);
		expect(screen.queryByRole("button", { name: "Sem jogador" })).not.toBeInTheDocument();
	});
});

describe("SubstitutionSheet", () => {
	const court = [p("a", 1), p("b", 2), p("c", 3)];
	const bench = [p("x", 8), p("y", 9)];

	it("needs as many entering as leaving before it can be confirmed", async () => {
		render(
			<SubstitutionSheet onCourt={court} bench={bench} onConfirm={vi.fn()} onCancel={vi.fn()} />,
		);
		const confirm = screen.getByRole("button", { name: "Confirmar substituição" });
		expect(confirm).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "1 · Jogador a" }));
		expect(confirm).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "8 · Jogador x" }));
		expect(confirm).toBeEnabled();
		await userEvent.click(screen.getByRole("button", { name: "9 · Jogador y" }));
		expect(confirm).toBeDisabled();
	});

	it("makes several substitutions in one action, pairing them in the order chosen", async () => {
		const onConfirm = vi.fn();
		render(
			<SubstitutionSheet onCourt={court} bench={bench} onConfirm={onConfirm} onCancel={vi.fn()} />,
		);
		await userEvent.click(screen.getByRole("button", { name: "2 · Jogador b" }));
		await userEvent.click(screen.getByRole("button", { name: "1 · Jogador a" }));
		await userEvent.click(screen.getByRole("button", { name: "9 · Jogador y" }));
		await userEvent.click(screen.getByRole("button", { name: "8 · Jogador x" }));
		await userEvent.click(screen.getByRole("button", { name: "Confirmar substituição" }));
		expect(onConfirm).toHaveBeenCalledWith([
			{ outId: "b", inId: "y" },
			{ outId: "a", inId: "x" },
		]);
	});

	it("unticks a choice when tapped again", async () => {
		render(
			<SubstitutionSheet onCourt={court} bench={bench} onConfirm={vi.fn()} onCancel={vi.fn()} />,
		);
		const a = screen.getByRole("button", { name: "1 · Jogador a" });
		await userEvent.click(a);
		expect(a).toHaveAttribute("aria-pressed", "true");
		await userEvent.click(a);
		expect(a).toHaveAttribute("aria-pressed", "false");
	});

	it("says so when there is nobody on the bench", () => {
		render(<SubstitutionSheet onCourt={court} bench={[]} onConfirm={vi.fn()} onCancel={vi.fn()} />);
		expect(screen.getByText("Sem jogadores no banco.")).toBeInTheDocument();
	});
});
