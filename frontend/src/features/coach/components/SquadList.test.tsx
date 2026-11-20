import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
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
		position: null,
		photoUrl: null,
		height: null,
		weight: null,
		injury: null,
		emd: null,
		...overrides,
	};
}

describe("SquadList", () => {
	it("shows the birth quarter only when asked", () => {
		render(<SquadList athletes={[athlete()]} onSelect={() => {}} showBirthQuarter />);
		expect(screen.getByText("T1")).toBeInTheDocument();
		cleanup();
		render(<SquadList athletes={[athlete()]} onSelect={() => {}} />);
		expect(screen.queryByText("T1")).not.toBeInTheDocument();
	});

	it("shows the shirt number, the name and an available status by default", () => {
		render(<SquadList athletes={[athlete()]} onSelect={() => {}} />);

		expect(screen.getByText("7")).toBeInTheDocument();
		expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		expect(screen.getByText("Disponível")).toBeInTheDocument();
	});

	it("shows the position unless the team is too young for one", () => {
		const { rerender } = render(
			<SquadList athletes={[athlete({ position: "FIXO" })]} onSelect={() => {}} />,
		);
		expect(screen.getByText("Fixo")).toBeInTheDocument();
		rerender(
			<SquadList
				athletes={[athlete({ position: "FIXO" })]}
				onSelect={() => {}}
				showPositions={false}
			/>,
		);
		expect(screen.queryByText("Fixo")).toBeNull();
	});

	it("leaves the number blank for an athlete without one, rather than a red dash", () => {
		render(<SquadList athletes={[athlete({ jerseyNumber: null })]} onSelect={() => {}} />);

		expect(screen.queryByText("—")).not.toBeInTheDocument();
	});

	it("explains an injury and when the athlete is expected back", () => {
		render(
			<SquadList
				athletes={[
					athlete({
						injury: { description: "Entorse", expectedReturn: "2026-11-02", stage: 3 },
					}),
				]}
				onSelect={() => {}}
			/>,
		);

		expect(screen.getByText("Etapa 3")).toBeInTheDocument();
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

describe("SquadList warnings", () => {
	it("warns about the EMD whenever the team's sport sends one", () => {
		// The backend leaves emd out (null) for sports without an EMD, so the badge follows the data.
		render(<SquadList athletes={[athlete({ emd: "EXPIRED" })]} onSelect={() => {}} />);
		expect(screen.getByText("EMD caducado")).toBeInTheDocument();
		cleanup();
		render(<SquadList athletes={[athlete({ emd: null })]} onSelect={() => {}} />);
		expect(screen.queryByText(/EMD/)).not.toBeInTheDocument();
	});
});

describe("SquadList attendance", () => {
	it("shows each athlete's attendance when it is known, and says nothing when it is not", () => {
		const attendance = new Map([
			["a1", { athleteId: "a1", sessions: 4, attended: 3, percent: 75 }],
			["a2", { athleteId: "a2", sessions: 0, attended: 0, percent: null }],
		]);
		render(
			<SquadList
				athletes={[athlete({ athleteId: "a1" }), athlete({ athleteId: "a2", name: "Rui" })]}
				onSelect={() => {}}
				attendance={attendance}
			/>,
		);
		expect(screen.getByText("75% de presenças")).toHaveAttribute("title", "3 de 4 treinos");
		expect(screen.getAllByText(/de presenças/)).toHaveLength(1);
	});
});
