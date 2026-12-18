import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_DETAILS } from "@/api/coachLibrary";
import type { DraftExercise } from "../plan/utPlan";
import { PlanExerciseDialog } from "./PlanExerciseDialog";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

afterEach(cleanup);

const fromLibrary: DraftExercise = {
	key: "k1",
	sourceExerciseId: "e1",
	sourceVersion: 2,
	content: {
		name: "Rondo",
		part: "INITIAL",
		form: null,
		space: null,
		players: 6,
		playersMax: null,
		constraints: null,
		objectives: null,
		description: "Como se joga",
		durationSeconds: 600,
		repetitions: 2,
		restSeconds: null,
		diagramDocumentId: null,
		diagramUrl: null,
		details: NO_DETAILS,
	},
};

function show(exercise: DraftExercise | null, defaultGoalkeeper = false) {
	const h = {
		createInLibrary: vi.fn().mockResolvedValue({ id: "new1", currentVersion: 1, diagramUrl: null }),
		updateInLibrary: vi.fn().mockResolvedValue({ id: "e1", currentVersion: 3, diagramUrl: null }),
		onSave: vi.fn(),
		onClose: vi.fn(),
	};
	render(
		<PlanExerciseDialog
			exercise={exercise}
			upload={vi.fn()}
			defaultGoalkeeper={defaultGoalkeeper}
			{...h}
		/>,
	);
	return h;
}

describe("PlanExerciseDialog", () => {
	it("puts a new exercise in the library too, and in the plan", async () => {
		const h = show(null);
		await userEvent.type(screen.getByLabelText(/Nome/), "Jogo 5x5");
		await userEvent.type(screen.getByLabelText("Descrição"), "Como se joga");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		await waitFor(() => expect(h.onSave).toHaveBeenCalled());
		expect(h.createInLibrary).toHaveBeenCalledWith(expect.objectContaining({ name: "Jogo 5x5" }));
		expect(h.onSave.mock.calls[0]?.[0]).toMatchObject({
			sourceExerciseId: "new1",
			sourceVersion: 1,
			content: { name: "Jogo 5x5" },
		});
	});

	it("starts a new exercise as a goalkeepers' one from their lane", async () => {
		const h = show(null, true);
		await userEvent.type(screen.getByLabelText(/Nome/), "Saídas");
		await userEvent.type(screen.getByLabelText("Descrição"), "Saídas aos cruzamentos");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		await waitFor(() => expect(h.onSave).toHaveBeenCalled());
		expect(h.onSave.mock.calls[0]?.[0]).toMatchObject({
			content: { details: { goalkeeper: true } },
		});
	});

	it("saves untouched content without asking anything", async () => {
		const h = show(fromLibrary);
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		expect(h.onSave).toHaveBeenCalledWith(fromLibrary);
		expect(h.updateInLibrary).not.toHaveBeenCalled();
	});

	async function change() {
		await userEvent.clear(screen.getByLabelText("Jogadores (mín.)"));
		await userEvent.type(screen.getByLabelText("Jogadores (mín.)"), "8");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
	}

	it("asks where changes go, and 'Só nesta UT' leaves the library alone", async () => {
		const h = show(fromLibrary);
		await change();
		await userEvent.click(await screen.findByRole("button", { name: /Só nesta UT/ }));
		expect(h.updateInLibrary).not.toHaveBeenCalled();
		expect(h.createInLibrary).not.toHaveBeenCalled();
		expect(h.onSave.mock.calls[0]?.[0]).toMatchObject({
			sourceExerciseId: "e1",
			sourceVersion: 2,
			content: { players: 8 },
		});
	});

	it("'Atualizar na biblioteca' overwrites the original and follows its new version", async () => {
		const h = show(fromLibrary);
		await change();
		await userEvent.click(await screen.findByRole("button", { name: /Atualizar na biblioteca/ }));
		await waitFor(() => expect(h.onSave).toHaveBeenCalled());
		expect(h.updateInLibrary).toHaveBeenCalledWith("e1", expect.objectContaining({ players: 8 }));
		expect(h.onSave.mock.calls[0]?.[0]).toMatchObject({ sourceExerciseId: "e1", sourceVersion: 3 });
	});

	it("'Guardar como novo' creates another library exercise and points the plan at it", async () => {
		const h = show(fromLibrary);
		await change();
		await userEvent.click(await screen.findByRole("button", { name: /Guardar como novo/ }));
		await waitFor(() => expect(h.onSave).toHaveBeenCalled());
		expect(h.createInLibrary).toHaveBeenCalled();
		expect(h.updateInLibrary).not.toHaveBeenCalled();
		expect(h.onSave.mock.calls[0]?.[0]).toMatchObject({
			sourceExerciseId: "new1",
			sourceVersion: 1,
		});
	});

	it("keeps a change of load in this training, without asking about the library", async () => {
		const h = show(fromLibrary);
		await userEvent.clear(screen.getByLabelText("Duração (min ou m:ss)"));
		await userEvent.type(screen.getByLabelText("Duração (min ou m:ss)"), "12");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		expect(h.updateInLibrary).not.toHaveBeenCalled();
		expect(h.createInLibrary).not.toHaveBeenCalled();
		expect(h.onSave.mock.calls[0]?.[0]).toMatchObject({
			sourceExerciseId: "e1",
			sourceVersion: 2,
			content: { durationSeconds: 720 },
		});
	});

	it("shows a library failure and stays open", async () => {
		const h = show(null);
		h.createInLibrary.mockRejectedValue(new Error("Sem ligação"));
		await userEvent.type(screen.getByLabelText(/Nome/), "X");
		await userEvent.type(screen.getByLabelText("Descrição"), "Como se joga");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(h.onSave).not.toHaveBeenCalled();
	});
});
