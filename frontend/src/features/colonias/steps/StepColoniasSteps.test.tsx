import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ColoniasEdition } from "@/api/colonias";
import { StepColoniasSummary } from "./StepColoniasSummary";
import { StepEditionSelect } from "./StepEditionSelect";

afterEach(cleanup);

const edition = {
	id: "ed-1",
	name: "Colónias Julho",
	startDate: "2027-07-19",
	endDate: "2027-07-23",
	price: 130,
	maxCapacity: 20,
	enrollmentCount: 20,
	waitlistEnabled: false,
	isOpen: true,
} as unknown as ColoniasEdition;

describe("Colónias steps", () => {
	it("shows dates the Portuguese way and doesn't let a full edition without waiting list be picked", () => {
		render(
			<StepEditionSelect
				editions={[edition]}
				selectedEditionId={null}
				setSelectedEditionId={vi.fn()}
				onBack={vi.fn()}
				onNext={vi.fn()}
			/>,
		);

		expect(screen.getByText(/19\/07\/2027 — 23\/07\/2027/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Colónias Julho/ })).toBeDisabled();
	});

	it("summarises with readable dates and school year, and a dash for an athlete's guardian", () => {
		render(
			<StepColoniasSummary
				childName="Rui"
				childBirthDate="2018-03-02"
				schoolYear="ANO_3"
				parentName=""
				parentEmail=""
				edition={edition}
				observations=""
				setObservations={vi.fn()}
				submitting={false}
				submitError={null}
				onBack={vi.fn()}
				onSubmit={vi.fn()}
			/>,
		);

		expect(screen.getByText("02/03/2018")).toBeInTheDocument();
		expect(screen.queryByText("ANO_3")).toBeNull();
		expect(screen.queryByText(" ()")).toBeNull();
		expect(screen.getByText("-")).toBeInTheDocument();
	});
});
