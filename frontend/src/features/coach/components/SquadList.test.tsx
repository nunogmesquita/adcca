import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
import { ClinicalStatusBadge } from "./ClinicalStatusBadge";
import { SquadList } from "./SquadList";

afterEach(() => {
	cleanup();
});

function athlete(overrides: Partial<SquadAthlete> = {}): SquadAthlete {
	return {
		athleteId: "a1",
		name: "Tomás Ferreira",
		birthDate: "2013-03-10",
		gender: "M",
		jerseyNumber: 7,
		photoUrl: null,
		height: null,
		weight: null,
		clinicalStatus: null,
		...overrides,
	};
}

describe("SquadList", () => {
	it("shows the shirt number, the name and an available status by default", () => {
		render(<SquadList athletes={[athlete()]} onSelect={() => {}} />);

		expect(screen.getByText("7")).toBeInTheDocument();
		expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		expect(screen.getByText("Disponível")).toBeInTheDocument();
	});

	it("shows a dash for an athlete without a number", () => {
		render(<SquadList athletes={[athlete({ jerseyNumber: null })]} onSelect={() => {}} />);

		expect(screen.getByText("—")).toBeInTheDocument();
	});

	it("explains an injury and when the athlete is expected back", () => {
		render(
			<SquadList
				athletes={[
					athlete({
						clinicalStatus: {
							status: "INJURED",
							injuryDescription: "Entorse",
							expectedReturn: "2026-11-02",
							notes: null,
							updatedAt: null,
						},
					}),
				]}
				onSelect={() => {}}
			/>,
		);

		expect(screen.getByText("Lesionado")).toBeInTheDocument();
		expect(screen.getByText(/Entorse · .*02\/11\/2026/)).toBeInTheDocument();
	});

	it("opens the athlete from anywhere on the row", () => {
		const onSelect = vi.fn();
		const tomas = athlete();
		render(
			<SquadList
				athletes={[tomas, athlete({ athleteId: "a2", name: "Rui Costa" })]}
				onSelect={onSelect}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: /Rui Costa/ }));

		expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ athleteId: "a2" }));
	});
});

describe("ClinicalStatusBadge", () => {
	it.each([
		["AVAILABLE", "Disponível", "text-status-success-text"],
		["INJURED", "Lesionado", "text-status-danger-text"],
		["RECOVERING", "Em recuperação", "text-status-warning-text"],
		["SUSPENDED", "Suspenso", "text-status-neutral-text"],
	] as const)("%s reads as '%s' in its own colour", (status, label, colour) => {
		render(<ClinicalStatusBadge status={status} />);

		expect(screen.getByText(label)).toHaveClass(colour);
	});
});
