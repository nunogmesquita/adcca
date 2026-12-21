import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LivePlayer } from "../livePlayers";
import { OutcomeSheet, PlayerPickerSheet } from "./PickerSheets";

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
	it("shows each player's photo, or their initial when there is none, beside the name", () => {
		render(
			<PlayerPickerSheet
				title="Qual jogador?"
				players={[{ ...p("a", 7), photoUrl: "https://photos.test/a.jpg" }, p("b", null)]}
				onPick={vi.fn()}
				onCancel={vi.fn()}
			/>,
		);
		const withPhoto = screen.getByRole("button", { name: "7 · Jogador a" });
		expect(withPhoto.querySelector("img")?.getAttribute("src")).toBe("https://photos.test/a.jpg");
		const without = screen.getByRole("button", { name: "Jogador b" });
		expect(without.querySelector("img")).toBeNull();
		expect(without.textContent).toContain("J");
	});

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
