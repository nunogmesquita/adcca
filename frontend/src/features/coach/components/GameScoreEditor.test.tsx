import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyGameForm, type GameForm } from "../calendar/gameForm";
import { GameScoreEditor } from "./GameScoreEditor";

afterEach(cleanup);

const away: GameForm = { ...emptyGameForm(), homeAway: "AWAY", goalsFor: "5", goalsAgainst: "0" };

function show(props: Partial<Parameters<typeof GameScoreEditor>[0]> = {}) {
	const handlers = { onOpen: vi.fn(), onChange: vi.fn(), onCancel: vi.fn(), onSave: vi.fn() };
	render(
		<GameScoreEditor
			homeName="CR Candoso"
			awayName="ADCCA"
			score="0 – 5"
			result="win"
			value={null}
			{...handlers}
			{...props}
		/>,
	);
	return handlers;
}

describe("GameScoreEditor", () => {
	it("opens the editor when the score is clicked", async () => {
		const { onOpen } = show();
		await userEvent.click(screen.getByRole("button", { name: "Editar resultado" }));
		expect(onOpen).toHaveBeenCalled();
	});

	it("offers to add a result while there is none, and only shows the score offline", () => {
		show({ score: null, result: null });
		expect(screen.getByRole("button", { name: /Adicionar resultado/ })).toBeInTheDocument();
		cleanup();
		show({ readOnly: true });
		expect(screen.getByText("0 – 5")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("puts the home side first, so an away game reads as the score does", () => {
		show({ value: away });
		const [home, visitor] = screen.getAllByRole("textbox");
		expect(home).toHaveAccessibleName("Golos CR Candoso");
		expect(home).toHaveValue("0");
		expect(visitor).toHaveAccessibleName("Golos ADCCA");
		expect(visitor).toHaveValue("5");
		expect(home).toHaveFocus();
	});

	it("keeps only digits and writes them to our side or theirs", async () => {
		const { onChange } = show({ value: away });
		await userEvent.type(screen.getByLabelText("Golos CR Candoso"), "x");
		expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ goalsAgainst: "0x" }));
		await userEvent.type(screen.getByLabelText("Golos CR Candoso"), "2");
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ goalsAgainst: "02" }));
	});

	it("saves on Enter and cancels on Escape", async () => {
		const { onSave, onCancel } = show({ value: away });
		await userEvent.type(screen.getByLabelText("Golos ADCCA"), "{Enter}");
		expect(onSave).toHaveBeenCalled();
		await userEvent.keyboard("{Escape}");
		expect(onCancel).toHaveBeenCalled();
	});

	it("shows why it cannot be saved and blocks the save", () => {
		show({ value: away, problem: "Falta um set" });
		expect(screen.getByText("Falta um set")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
	});
});
