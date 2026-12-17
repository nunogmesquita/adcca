import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WeekPlan } from "@/api/coachPlan";
import { CurrentWeekObjectives } from "./CurrentWeekObjectives";

const api = vi.hoisted(() => ({ fetchWeekPlan: vi.fn(), saveWeekPlan: vi.fn() }));
vi.mock("@/api/coachPlan", () => api);

const week = (objectives: string[]): WeekPlan => ({
	weekStart: "2026-12-14",
	objectives,
	lastGameNotes: "Boa pressão",
	opponentNotes: null,
	sessions: [],
});

function show(readOnly = false) {
	render(
		<CurrentWeekObjectives
			teamId="t1"
			monday="2026-12-14"
			offered={["Finalização", "Transições"]}
			readOnly={readOnly}
		/>,
	);
}

beforeEach(() => {
	api.fetchWeekPlan.mockReset();
	api.saveWeekPlan.mockReset();
});
afterEach(cleanup);

describe("CurrentWeekObjectives", () => {
	it("shows the week's objectives in one line", async () => {
		api.fetchWeekPlan.mockResolvedValue(week(["Finalização", "Jogo curto"]));
		show();
		expect(await screen.findByText("Finalização · Jogo curto")).toBeInTheDocument();
		expect(api.fetchWeekPlan).toHaveBeenCalledWith("t1", "2026-12-14");
	});

	it("shows nothing read-only when the week has none", async () => {
		api.fetchWeekPlan.mockResolvedValue(week([]));
		show(true);
		await vi.waitFor(() => expect(api.fetchWeekPlan).toHaveBeenCalled());
		expect(screen.queryByText(/objetivos/i)).toBeNull();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("edits them, keeping the notes on the games", async () => {
		api.fetchWeekPlan.mockResolvedValue(week(["Finalização"]));
		api.saveWeekPlan.mockResolvedValue(week(["Transições", "Jogo curto"]));
		show();
		await userEvent.click(
			await screen.findByRole("button", { name: "Editar os objetivos da semana" }),
		);
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Finalização" }));
		await userEvent.click(within(dialog).getByRole("button", { name: "Transições" }));
		await userEvent.type(within(dialog).getByRole("textbox"), "Jogo curto");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));
		expect(api.saveWeekPlan).toHaveBeenCalledWith("t1", "2026-12-14", {
			objectives: ["Transições", "Jogo curto"],
			lastGameNotes: "Boa pressão",
			opponentNotes: null,
		});
		expect(await screen.findByText("Transições · Jogo curto")).toBeInTheDocument();
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});
