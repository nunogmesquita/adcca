import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DraftExercise } from "../plan/utPlan";
import { PlanExerciseCard } from "./PlanExerciseCard";

afterEach(cleanup);

const exercise: DraftExercise = {
	key: "k1",
	sourceExerciseId: "e1",
	sourceVersion: 3,
	content: {
		name: "Rondo 4x2",
		part: "INITIAL",
		form: null,
		space: null,
		players: 6,
		constraints: null,
		objectives: "Circulação",
		description: null,
		durationSeconds: 600,
		repetitions: 2,
		restSeconds: null,
		diagramDocumentId: null,
		diagramUrl: null,
	},
};

function show(over: { up?: boolean; down?: boolean } = {}) {
	const handlers = { onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn() };
	render(
		<ul>
			<PlanExerciseCard
				exercise={exercise}
				volume={{ key: "k1", minutes: 20, cumulative: 35 }}
				canMoveUp={over.up ?? true}
				canMoveDown={over.down ?? true}
				{...handlers}
			/>
		</ul>,
	);
	return handlers;
}

describe("PlanExerciseCard", () => {
	it("ticks an exercise as not done, where the team records it", async () => {
		const onToggleNotDone = vi.fn();
		render(
			<PlanExerciseCard
				exercise={exercise}
				volume={{ key: "k1", minutes: 10, cumulative: 10 }}
				canMoveUp={false}
				canMoveDown={false}
				onEdit={vi.fn()}
				onMove={vi.fn()}
				onRemove={vi.fn()}
				onToggleNotDone={onToggleNotDone}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Não foi feito" }));
		expect(onToggleNotDone).toHaveBeenCalled();
		expect(screen.getByText("Por classificar")).toBeTruthy();
	});

	it("shows the time it takes, the running total, players and where it came from", () => {
		show();
		expect(screen.getByText("20 min")).toBeInTheDocument();
		expect(screen.getByText("Acumulado: 35 min")).toBeInTheDocument();
		expect(screen.getByText("6 jogadores")).toBeInTheDocument();
		expect(screen.getByText("Biblioteca")).toBeInTheDocument();
		expect(screen.getByText("Circulação")).toBeInTheDocument();
	});

	it("says how many can take part when told", () => {
		render(
			<ul>
				<PlanExerciseCard
					exercise={exercise}
					volume={{ key: "k1", minutes: 20, cumulative: 35 }}
					canMoveUp
					canMoveDown
					ableText="12 de 14 podem fazer"
					onEdit={vi.fn()}
					onMove={vi.fn()}
					onRemove={vi.fn()}
				/>
			</ul>,
		);
		expect(screen.getByText("12 de 14 podem fazer")).toBeInTheDocument();
	});

	it("edits and moves", async () => {
		const { onEdit, onMove } = show();
		await userEvent.click(screen.getByRole("button", { name: "Editar: Rondo 4x2" }));
		await userEvent.click(screen.getByRole("button", { name: "Subir: Rondo 4x2" }));
		await userEvent.click(screen.getByRole("button", { name: "Descer: Rondo 4x2" }));
		expect(onEdit).toHaveBeenCalled();
		expect(onMove).toHaveBeenNthCalledWith(1, -1);
		expect(onMove).toHaveBeenNthCalledWith(2, 1);
	});

	it("has a handle to drag it elsewhere", () => {
		show();
		expect(
			screen.getByRole("button", { name: "Arrastar para outro lugar: Rondo 4x2" }),
		).toBeInTheDocument();
	});

	it("asks before removing, and keeps it on cancel", async () => {
		const { onRemove } = show();
		await userEvent.click(screen.getByRole("button", { name: "Remover: Rondo 4x2" }));
		expect(screen.getByText("Remover o exercício do plano?")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(onRemove).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Remover: Rondo 4x2" }));
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));
		expect(onRemove).toHaveBeenCalledOnce();
	});

	it("cannot move past the ends of its part", () => {
		show({ up: false, down: false });
		expect(screen.getByRole("button", { name: "Subir: Rondo 4x2" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Descer: Rondo 4x2" })).toBeDisabled();
	});
});
