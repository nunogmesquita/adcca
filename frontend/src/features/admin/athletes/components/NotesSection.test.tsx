import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AthleteDetail, updateAthleteNotes } from "@/api/athletes";
import { NotesSection } from "./NotesSection";

vi.mock("@/api/athletes", () => ({ updateAthleteNotes: vi.fn() }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("NotesSection", () => {
	it("shows the notes with their line breaks, and who sees them", () => {
		render(
			<NotesSection athlete={{ id: "a-1", notes: "Alergia.\nVem de Vizela." }} onSaved={vi.fn()} />,
		);

		expect(screen.getByText(/Vem de Vizela\./)).toHaveClass("whitespace-pre-line");
		expect(screen.getByText("Só a administração vê estas notas.")).toBeInTheDocument();
	});

	it("saves what is written", async () => {
		// Given
		const saved = { id: "a-1", notes: "Boleia com o avô" } as AthleteDetail;
		vi.mocked(updateAthleteNotes).mockResolvedValue(saved);
		const onSaved = vi.fn();
		render(<NotesSection athlete={{ id: "a-1", notes: null }} onSaved={onSaved} />);
		expect(screen.getByText("Sem notas.")).toBeInTheDocument();

		// When
		await userEvent.click(screen.getByRole("button", { name: "Editar notas" }));
		await userEvent.type(screen.getByRole("textbox", { name: "Notas" }), "Boleia com o avô");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
		expect(updateAthleteNotes).toHaveBeenCalledWith("a-1", "Boleia com o avô");
	});
});
