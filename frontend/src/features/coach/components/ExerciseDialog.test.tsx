import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Exercise } from "@/api/coachLibrary";
import { ExerciseDialog } from "./ExerciseDialog";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

afterEach(cleanup);

const exercise: Exercise = {
	id: "e1",
	name: "Rondo",
	part: "INITIAL",
	form: null,
	space: null,
	players: 6,
	constraints: null,
	objectives: null,
	description: null,
	durationMinutes: 10,
	repetitions: 2,
	restSeconds: null,
	diagramDocumentId: null,
	diagramUrl: null,
	currentVersion: 2,
	authorName: "Rita",
	authorId: "c1",
	lastEditorName: "Rui",
	updatedAt: "2026-10-16T10:00:00Z",
	versions: [
		{ versionNo: 2, authorName: "Rui", createdAt: "2026-10-16T10:00:00Z", name: "Rondo" },
		{ versionNo: 1, authorName: "Rita", createdAt: "2026-10-10T10:00:00Z", name: "Rondo" },
	],
};

function show(options: { exercise?: Exercise | null; canDelete?: boolean } = {}) {
	const handlers = {
		onSave: vi.fn().mockResolvedValue(undefined),
		onRestore: vi.fn().mockResolvedValue(undefined),
		onDelete: vi.fn().mockResolvedValue(undefined),
		onClose: vi.fn(),
	};
	render(
		<ExerciseDialog
			exercise={options.exercise === undefined ? exercise : options.exercise}
			canDelete={options.canDelete ?? true}
			upload={vi.fn()}
			{...handlers}
		/>,
	);
	return handlers;
}

describe("ExerciseDialog", () => {
	it("creates an exercise only once it has a name", async () => {
		const { onSave } = show({ exercise: null });
		const save = screen.getByRole("button", { name: "Guardar exercício" });
		expect(save).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome/), "Jogo 5x5");
		await userEvent.click(save);
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: "Jogo 5x5" })),
		);
	});

	it("edits an existing exercise and shows who changed it last and its versions", () => {
		show();
		expect(screen.getByLabelText(/Nome/)).toHaveValue("Rondo");
		expect(screen.getAllByText(/Rui · /).length).toBeGreaterThan(0);
		expect(screen.getByText("Versões")).toBeInTheDocument();
	});

	it("explains what is wrong with a number", async () => {
		show();
		await userEvent.clear(screen.getByLabelText("Jogadores (mín.)"));
		await userEvent.type(screen.getByLabelText("Jogadores (mín.)"), "99");
		expect(screen.getAllByText("O nº de jogadores vai de 0 a 40.").length).toBeGreaterThan(0);
		expect(screen.getByRole("button", { name: "Guardar exercício" })).toBeDisabled();
	});

	it("deletes only for its author, after confirming", async () => {
		const { onDelete } = show();
		await userEvent.click(screen.getByRole("button", { name: "Eliminar exercício" }));
		expect(onDelete).not.toHaveBeenCalled();
		const confirm = screen.getAllByRole("button", { name: "Eliminar exercício" }).at(-1);
		await userEvent.click(confirm as HTMLElement);
		await waitFor(() => expect(onDelete).toHaveBeenCalled());
	});

	it("hides delete from other coaches", () => {
		show({ canDelete: false });
		expect(screen.queryByRole("button", { name: "Eliminar exercício" })).not.toBeInTheDocument();
	});

	it("shows why a save failed and stays open", async () => {
		const onSave = vi.fn().mockRejectedValue(new Error("Sem ligação"));
		render(
			<ExerciseDialog
				exercise={exercise}
				canDelete={false}
				upload={vi.fn()}
				onSave={onSave}
				onRestore={vi.fn()}
				onDelete={vi.fn()}
				onClose={vi.fn()}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar exercício" })).toBeEnabled();
	});
});
