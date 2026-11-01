import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Blackout, TeamSeasonSettings } from "@/api/coachCalendar";
import { CalendarSettings } from "./CalendarSettings";

afterEach(cleanup);

const settings: TeamSeasonSettings = {
	trainingStart: "2026-09-14",
	trainingEnd: "2027-06-30",
	defaultStart: "2026-09-01",
	defaultEnd: "2027-07-31",
	configured: true,
	generatedAt: "2026-09-01T10:00:00Z",
	wellnessEnabled: false,
};

const teamBreak: Blackout = {
	id: "t1",
	season: "2026/2027",
	kind: "TEAM",
	name: "Torneio fora",
	startDate: "2026-11-06",
	endDate: "2026-11-08",
	teamId: "team",
};

function show(
	blackouts: Blackout[] = [teamBreak],
	extra: { onToggleWellness?: () => Promise<void> } = {},
) {
	const handlers = {
		onSavePeriod: vi.fn().mockResolvedValue(undefined),
		onGenerate: vi.fn().mockResolvedValue(undefined),
		onAddBlackout: vi.fn().mockResolvedValue(undefined),
		onRemoveBlackout: vi.fn().mockResolvedValue(undefined),
	};
	render(
		<CalendarSettings settings={settings} teamBlackouts={blackouts} {...handlers} {...extra} />,
	);
	return handlers;
}

describe("CalendarSettings", () => {
	it("offers the wellness questions only when the team's age uses them", async () => {
		show();
		expect(screen.queryByRole("switch", { name: "Perguntas de bem-estar" })).toBeNull();
		cleanup();
		const onToggleWellness = vi.fn().mockResolvedValue(undefined);
		show([teamBreak], { onToggleWellness });
		await userEvent.click(screen.getByRole("switch", { name: "Perguntas de bem-estar" }));
		expect(onToggleWellness).toHaveBeenCalledWith(true);
	});

	it("summarises the training period in its heading", () => {
		show();
		expect(screen.getByText(/14\/09\/2026/)).toBeInTheDocument();
	});

	it("asks for the missing trainings", async () => {
		const { onGenerate } = show();
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos em falta" }));
		expect(onGenerate).toHaveBeenCalled();
	});

	it("saves a changed training period", async () => {
		const { onSavePeriod } = show();
		await userEvent.click(screen.getByRole("button", { name: "Guardar período" }));
		expect(onSavePeriod).toHaveBeenCalledWith({ start: "2026-09-14", end: "2027-06-30" });
	});

	it("lists the team's own days off and removes one", async () => {
		const { onRemoveBlackout } = show();
		expect(screen.getByText("Torneio fora")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));
		expect(onRemoveBlackout).toHaveBeenCalledWith("t1");
	});

	it("marks new days off, once the reason and both dates are filled in", async () => {
		const { onAddBlackout } = show([]);
		const add = screen.getByRole("button", { name: "Marcar" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Motivo/), "Passeio");
		await userEvent.type(screen.getByLabelText(/^De/), "2026-12-01");
		await userEvent.type(screen.getByLabelText(/^Até/), "2026-12-03");
		await userEvent.click(add);
		expect(onAddBlackout).toHaveBeenCalledWith({
			name: "Passeio",
			startDate: "2026-12-01",
			endDate: "2026-12-03",
		});
	});

	it("shows why an action failed", async () => {
		const handlers = show();
		handlers.onGenerate.mockRejectedValue(new Error("A equipa não tem horário de treinos."));
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos em falta" }));
		await waitFor(() =>
			expect(screen.getByText("A equipa não tem horário de treinos.")).toBeInTheDocument(),
		);
	});
});
