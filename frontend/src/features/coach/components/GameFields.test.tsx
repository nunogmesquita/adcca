import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/opponentClubs", () => ({
	fetchClubs: vi.fn().mockResolvedValue([
		{
			id: "c1",
			name: "Académico",
			initials: "AC",
			crestUrl: null,
			pavilionName: "Pavilhão de Braga",
			pavilionMapsUrl: "https://maps.app.goo.gl/x",
			games: 2,
			updatedByName: null,
			updatedAt: null,
		},
	]),
	createClub: vi.fn(),
}));

import { emptyGameForm, type GameForm } from "../calendar/gameForm";
import { GameFields } from "./GameFields";
import { GameResultFields } from "./GameResultFields";

afterEach(cleanup);

function Harness({
	onChange,
	Component = GameFields,
	showStatus = true,
}: {
	onChange: (v: GameForm) => void;
	Component?: typeof GameFields;
	showStatus?: boolean;
}) {
	const [value, setValue] = useState(emptyGameForm("Distrital"));
	return (
		<Component
			value={value}
			showStatus={showStatus}
			onChange={(v) => {
				setValue(v);
				onChange(v);
			}}
		/>
	);
}

const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0] as GameForm;

describe("GameFields", () => {
	it("asks no status for a new game, which is always scheduled", () => {
		render(<Harness onChange={vi.fn()} showStatus={false} />);
		expect(screen.queryByLabelText(/Estado/)).toBeNull();
	});

	it("starts with the team's competition and the usual choices", () => {
		render(<Harness onChange={vi.fn()} />);
		expect(screen.getByDisplayValue("Distrital")).toBeInTheDocument();
		expect(screen.getByLabelText(/Tipo de jogo/)).toHaveValue("official");
		expect(screen.getByLabelText(/Registar os jogadores/)).toBeChecked();
	});

	it("reports what is typed and chosen", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		await userEvent.type(screen.getByRole("searchbox", { name: /Adversário/ }), "acad");
		await userEvent.click(await screen.findByRole("button", { name: /Académico/ }));
		expect(last(onChange)).toMatchObject({
			opponentClubId: "c1",
			opponent: "Académico",
			venue: "Pavilhão de Braga",
			venueMapsUrl: "https://maps.app.goo.gl/x",
		});
		await userEvent.selectOptions(screen.getByLabelText(/Estado/), "POSTPONED");
		expect(last(onChange).status).toBe("POSTPONED");
		await userEvent.selectOptions(screen.getByLabelText(/Tipo de jogo/), "friendly");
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
		expect(screen.queryByLabelText("Grandes penalidades · Golos da ADCCA")).toBeNull();
		await userEvent.click(screen.getByLabelText("Houve penáltis"));
		await userEvent.type(screen.getByLabelText("Grandes penalidades · Golos da ADCCA"), "3");
		expect(last(onChange)).toMatchObject({
			goalsFor: "4",
			goalsAgainst: "2",
			hadPenalties: true,
			penaltiesFor: "3",
			hadExtraTime: false,
		});
	});
});

describe("GameFields for a team that does not record games live", () => {
	it("leaves out the half length and the player recording", () => {
		render(<GameFields value={emptyGameForm()} onChange={vi.fn()} live={false} />);
		expect(screen.queryByLabelText(/Duração de cada parte/)).toBeNull();
		expect(screen.queryByRole("radio", { name: "Banco" })).toBeNull();
		expect(screen.queryByRole("radio", { name: "Observador" })).toBeNull();
		expect(screen.queryByLabelText(/Registar os jogadores/)).toBeNull();
		expect(screen.getByLabelText(/Tipo de jogo/)).toBeInTheDocument();
	});
});

describe("GameFields and the team's competition", () => {
	const competition = { competitionName: "Campeonato Distrital", serie: 2 };

	it("shows an official game's competition from the team, not as text to type", () => {
		render(<GameFields value={emptyGameForm()} onChange={vi.fn()} competition={competition} />);

		expect(screen.getByText("Campeonato Distrital · Série 2")).toBeInTheDocument();
		expect(screen.queryByRole("textbox", { name: /Competição/ })).toBeNull();
		expect(screen.getByRole("textbox", { name: /Jornada/ })).toBeInTheDocument();
	});

	it("asks for the competition by hand only while the team has none", () => {
		render(<GameFields value={emptyGameForm()} onChange={vi.fn()} />);

		expect(screen.getByText(/A equipa ainda não tem competição/)).toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: /Competição/ })).toBeInTheDocument();
	});

	it("leaves a friendly with no competition, série or jornada", () => {
		render(
			<GameFields
				value={{ ...emptyGameForm(), official: false }}
				onChange={vi.fn()}
				competition={competition}
			/>,
		);

		expect(screen.queryByText("Campeonato Distrital · Série 2")).toBeNull();
		expect(screen.queryByRole("textbox", { name: /Jornada/ })).toBeNull();
		expect(screen.queryByRole("textbox", { name: /Série/ })).toBeNull();
	});
});
