import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ColoniasEdition } from "@/api/colonias";
import { EMPTY_COLONIAS_ANSWERS } from "../coloniasAnswers";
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
				selected=""
				onSelect={vi.fn()}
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
				answers={{
					...EMPTY_COLONIAS_ANSWERS,
					isAdccaAthlete: true,
					athleteId: "a1",
					childName: "Rui",
					childBirthDate: "2018-03-02",
					schoolYear: "ANO_3",
				}}
				onChange={vi.fn()}
				edition={edition}
				submitting={false}
				error={null}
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
