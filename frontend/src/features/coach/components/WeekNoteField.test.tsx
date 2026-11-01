import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WeekNoteField } from "./WeekNoteField";

const api = vi.hoisted(() => ({ fetchWeekPlan: vi.fn(), saveWeekPlan: vi.fn() }));
vi.mock("@/api/coachPlan", () => api);

afterEach(cleanup);

describe("WeekNoteField", () => {
	it("keeps a week's objectives as one note", async () => {
		const week = {
			weekStart: "2026-11-02",
			objectives: ["Passe"],
			lastGameNotes: null,
			opponentNotes: "Pivô forte",
			sessions: [],
		};
		api.fetchWeekPlan.mockResolvedValue(week);
		api.saveWeekPlan.mockResolvedValue({ ...week, objectives: ["Remate"] });
		render(<WeekNoteField teamId="t" day="2026-11-03" period="Semana 45" />);
		const note = await screen.findByRole("textbox");
		await userEvent.clear(note);
		await userEvent.type(note, "Remate");
		await userEvent.click(screen.getByRole("button", { name: "Guardar objetivos" }));
		await waitFor(() =>
			expect(api.saveWeekPlan).toHaveBeenCalledWith("t", "2026-11-03", {
				objectives: ["Remate"],
				lastGameNotes: null,
				opponentNotes: "Pivô forte",
			}),
		);
	});
});
