import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyGameForm, type GameForm } from "../calendar/gameForm";
import { GameFields } from "./GameFields";
import { GameResultFields } from "./GameResultFields";

afterEach(cleanup);

function Harness({
	onChange,
	Component = GameFields,
}: {
	onChange: (v: GameForm) => void;
	Component?: typeof GameFields;
}) {
	const [value, setValue] = useState(emptyGameForm("Distrital"));
	return (
		<Component
			value={value}
			onChange={(v) => {
				setValue(v);
				onChange(v);
			}}
		/>
	);
}

const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0] as GameForm;

describe("GameFields", () => {
	it("starts with the team's competition and the usual choices", () => {
		render(<Harness onChange={vi.fn()} />);
		expect(screen.getByDisplayValue("Distrital")).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "Banco" })).toBeChecked();
		expect(screen.getByLabelText(/Jogo oficial/)).toBeChecked();
		expect(screen.getByLabelText(/Registar os jogadores/)).toBeChecked();
	});

	it("reports what is typed and chosen", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		await userEvent.type(screen.getByRole("textbox", { name: /Adversário/ }), "Académico");
		expect(last(onChange).opponent).toBe("Académico");
		await userEvent.click(screen.getByText("Observador"));
		expect(last(onChange).analysisMode).toBe("ADVANCED");
		await userEvent.click(screen.getByLabelText(/Jogo oficial/));
		expect(last(onChange).official).toBe(false);
		await userEvent.selectOptions(screen.getByLabelText(/Duração de cada parte/), "30");
		expect(last(onChange).halfMinutes).toBe("30");
		await userEvent.selectOptions(screen.getByLabelText(/Local/), "AWAY");
		expect(last(onChange).homeAway).toBe("AWAY");
	});

	it("offers only 20, 25 and 30 minutes", () => {
		render(<Harness onChange={vi.fn()} />);
		const options = screen.getByLabelText(/Duração de cada parte/).querySelectorAll("option");
		expect([...options].map((o) => o.textContent)).toEqual([
			"20 minutos",
			"25 minutos",
			"30 minutos",
		]);
	});
});

describe("GameResultFields", () => {
	it("takes the goals and, when needed, extra time and penalties", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} Component={GameResultFields} />);
		await userEvent.type(screen.getByLabelText("Resultado · Golos da ADCCA"), "4");
		await userEvent.type(screen.getByLabelText("Resultado · Golos do adversário"), "2");
		await userEvent.type(screen.getByLabelText("Grandes penalidades · Golos da ADCCA"), "3");
		expect(last(onChange)).toMatchObject({
			goalsFor: "4",
			goalsAgainst: "2",
			penaltiesFor: "3",
			extraTimeFor: "",
		});
	});
});

describe("GameFields for a team that does not record games live", () => {
	it("leaves out the half length, the mode and the player recording", () => {
		render(<GameFields value={emptyGameForm()} onChange={vi.fn()} live={false} />);
		expect(screen.queryByLabelText(/Duração de cada parte/)).toBeNull();
		expect(screen.queryByRole("radio", { name: "Banco" })).toBeNull();
		expect(screen.queryByLabelText(/Registar os jogadores/)).toBeNull();
		expect(screen.getByLabelText(/Jogo oficial/)).toBeInTheDocument();
	});
});
