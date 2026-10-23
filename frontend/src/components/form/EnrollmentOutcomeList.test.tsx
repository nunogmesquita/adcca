import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EnrollmentOutcomeList } from "./EnrollmentOutcomeList";

afterEach(cleanup);

describe("EnrollmentOutcomeList", () => {
	it("says which activities are confirmed and which are on the waiting list, with the place", () => {
		render(
			<EnrollmentOutcomeList
				outcomes={[
					{ sport: "Futsal", level: "Petizes", status: "ACTIVE", waitlistPosition: null },
					{ sport: "Voleibol", level: "Minis", status: "WAITLISTED", waitlistPosition: 3 },
				]}
			/>,
		);

		expect(screen.getByText("Inscrito")).toBeInTheDocument();
		expect(screen.getByText("Lista de espera · Posição 3")).toBeInTheDocument();
		expect(screen.getByText("Futsal — Petizes")).toBeInTheDocument();
	});

	it("still says waiting list when the place is unknown", () => {
		render(
			<EnrollmentOutcomeList
				outcomes={[{ sport: "Xadrez", level: "A", status: "WAITLISTED", waitlistPosition: null }]}
			/>,
		);
		expect(screen.getByText("Lista de espera")).toBeInTheDocument();
	});

	it("renders nothing without outcomes", () => {
		const { container } = render(<EnrollmentOutcomeList outcomes={[]} />);
		expect(container).toBeEmptyDOMElement();
	});
});
