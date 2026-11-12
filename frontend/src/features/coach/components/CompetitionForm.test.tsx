import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamCompetition } from "@/api/coachTeams";
import { CompetitionForm } from "./CompetitionForm";

afterEach(() => {
	cleanup();
});

const existing: TeamCompetition = {
	id: "c1",
	teamId: "t1",
	season: "2026/2027",
	competitionName: "Liga",
	serie: 2,
	resultsUrl: "https://resultados.fpf.pt/liga",
	position: 3,
	points: 9,
	gamesPlayed: 5,
	wins: 3,
	draws: 0,
	losses: 2,
	goalsFor: 14,
	goalsAgainst: 9,
	nextOpponents: ["Aves", "Lousada"],
	createdAt: null,
	updatedAt: null,
};

function show(props: Partial<React.ComponentProps<typeof CompetitionForm>> = {}) {
	const onSave = vi.fn();
	const onCancel = vi.fn();
	render(
		<CompetitionForm
			initial={existing}
			saving={false}
			onSave={onSave}
			onCancel={onCancel}
			{...props}
		/>,
	);
	return { onSave, onCancel };
}

describe("CompetitionForm", () => {
	it("types the standings of the competition, with no name or série to set here", () => {
		show();

		expect(screen.getByText("Editar competição")).toBeInTheDocument();
		expect(screen.queryByLabelText(/Nome da competição/)).toBeNull();
		expect(screen.queryByLabelText("Série")).toBeNull();
		expect(screen.getByLabelText("Pontos")).toHaveValue(9);
		expect(screen.getByLabelText("Posição")).toHaveValue(3);
		expect(screen.getByLabelText(/Próximos adversários/)).toHaveValue("Aves, Lousada");
	});

	it("only allows non-negative whole numbers in the counts", () => {
		show();

		const points = screen.getByLabelText("Pontos");
		expect(points).toHaveAttribute("min", "0");
		expect(points).toHaveAttribute("step", "1");
	});

	it("saves the typed standings and keeps the competition's own name, série and link", async () => {
		const { onSave } = show();

		await userEvent.clear(screen.getByLabelText("Pontos"));
		await userEvent.type(screen.getByLabelText("Pontos"), "12");
		await userEvent.clear(screen.getByLabelText(/Próximos adversários/));
		await userEvent.type(screen.getByLabelText(/Próximos adversários/), "Aves,  Lousada , ");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({
				competitionName: "Liga",
				serie: 2,
				resultsUrl: "https://resultados.fpf.pt/liga",
				points: 12,
				nextOpponents: ["Aves", "Lousada"],
			}),
		);
	});

	it("does not submit a negative count: the browser's own check stops it", async () => {
		const { onSave } = show();

		await userEvent.clear(screen.getByLabelText("Vitórias"));
		await userEvent.type(screen.getByLabelText("Vitórias"), "-4");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(screen.getByLabelText("Vitórias")).toBeInvalid();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("shows why a save failed and keeps the form open", () => {
		show({ error: "Não pode ser negativo" });

		expect(screen.getByRole("alert")).toHaveTextContent("Não pode ser negativo");
	});

	it("cancels", async () => {
		const { onCancel } = show();

		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(onCancel).toHaveBeenCalledOnce();
	});

	it("asks a volleyball team for sets and no draws", () => {
		show({ sets: true });
		expect(screen.queryByLabelText(/Empates/)).toBeNull();
		expect(screen.getByLabelText(/Sets ganhos/)).toBeInTheDocument();
		expect(screen.getByLabelText(/Sets perdidos/)).toBeInTheDocument();
		expect(screen.queryByLabelText(/Golos marcados/)).toBeNull();
	});
});
