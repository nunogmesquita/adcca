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
			initial={null}
			saving={false}
			onSave={onSave}
			onCancel={onCancel}
			{...props}
		/>,
	);
	return { onSave, onCancel };
}

describe("CompetitionForm", () => {
	it("starts a new competition with zeros and no série or position", () => {
		show();

		expect(screen.getByText("Nova competição")).toBeInTheDocument();
		expect(screen.getByLabelText("Pontos")).toHaveValue(0);
		expect(screen.getByLabelText("Série")).toHaveValue(null);
		expect(screen.getByLabelText("Posição")).toHaveValue(null);
	});

	it("only allows non-negative whole numbers in the counts", () => {
		show();

		const points = screen.getByLabelText("Pontos");
		expect(points).toHaveAttribute("min", "0");
		expect(points).toHaveAttribute("step", "1");
	});

	it("does not save without a name", async () => {
		const { onSave } = show();

		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome da competição/), "  ");
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("saves the typed values, with opponents split on commas", async () => {
		const { onSave } = show();

		await userEvent.type(screen.getByLabelText(/Nome da competição/), "Taça");
		await userEvent.clear(screen.getByLabelText("Pontos"));
		await userEvent.type(screen.getByLabelText("Pontos"), "6");
		await userEvent.type(screen.getByLabelText(/Próximos adversários/), "Aves,  Lousada , ");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({
				competitionName: "Taça",
				serie: null,
				position: null,
				points: 6,
				nextOpponents: ["Aves", "Lousada"],
			}),
		);
	});

	it("does not submit a negative count: the browser's own check stops it", async () => {
		const { onSave } = show({ initial: existing });

		await userEvent.clear(screen.getByLabelText("Vitórias"));
		await userEvent.type(screen.getByLabelText("Vitórias"), "-4");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(screen.getByLabelText("Vitórias")).toBeInvalid();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("edits an existing competition", () => {
		show({ initial: existing });

		expect(screen.getByText("Editar competição")).toBeInTheDocument();
		expect(screen.getByLabelText(/Nome da competição/)).toHaveValue("Liga");
		expect(screen.getByLabelText(/Próximos adversários/)).toHaveValue("Aves, Lousada");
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
