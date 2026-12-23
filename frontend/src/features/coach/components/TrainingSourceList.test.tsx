import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlannedTraining } from "@/api/coachPlans";
import { TrainingSourceList } from "./TrainingSourceList";

afterEach(cleanup);

const team = (teamId: string, teamName: string) => ({
	teamId,
	teamName,
	level: "Iniciados",
	season: "2026/2027",
	coaches: [],
});
const training = (over: Partial<PlannedTraining>): PlannedTraining => ({
	eventId: "e1",
	startsAt: "2026-12-16T18:00:00Z",
	utNumber: 41,
	objectives: ["Saída de pressão"],
	exerciseCount: 6,
	totalMinutes: 80,
	...over,
});

function show(found: PlannedTraining[], teams = [team("t1", "Sub-15 A"), team("t2", "Sub-17 A")]) {
	const h = {
		loadTeams: vi.fn().mockResolvedValue(teams),
		loadTrainings: vi.fn().mockResolvedValue(found),
		onUseTraining: vi.fn().mockResolvedValue(undefined),
	};
	render(<TrainingSourceList teamId="t1" eventId="now" {...h} />);
	return h;
}

describe("TrainingSourceList", () => {
	it("opens on the team's own trainings, by month, without the one being planned", async () => {
		const h = show([
			training({}),
			training({ eventId: "now", utNumber: 42 }),
			training({ eventId: "e2", utNumber: 37, startsAt: "2026-11-25T18:00:00Z" }),
		]);
		expect(await screen.findByRole("region", { name: "dezembro" })).toBeInTheDocument();
		expect(screen.getByRole("region", { name: "novembro" })).toBeInTheDocument();
		expect(screen.queryByText(/UT 42/)).not.toBeInTheDocument();
		expect(h.loadTrainings).toHaveBeenCalledWith("t1");
	});

	it("finds a training by its objective, accents or not", async () => {
		show([training({}), training({ eventId: "e2", utNumber: 40, objectives: ["Finalização"] })]);
		await screen.findByText(/UT 41/);
		await userEvent.type(screen.getByRole("searchbox"), "finalizacao");
		expect(screen.getByText(/UT 40/)).toBeInTheDocument();
		expect(screen.queryByText(/UT 41/)).not.toBeInTheDocument();
	});

	it("uses a training of another team", async () => {
		const h = show([training({})]);
		await screen.findByText(/UT 41/);
		await userEvent.selectOptions(screen.getByRole("combobox", { name: /Equipa/ }), "t2");
		await waitFor(() => expect(h.loadTrainings).toHaveBeenCalledWith("t2"));
		await userEvent.click(await screen.findByRole("button", { name: /^Usar: UT 41/ }));
		expect(h.onUseTraining).toHaveBeenCalledWith("t2", expect.objectContaining({ eventId: "e1" }));
	});

	it("says so when no team has a planned training", async () => {
		show([], []);
		expect(
			await screen.findByText("Ainda não há treinos planeados para usar."),
		).toBeInTheDocument();
	});
});
