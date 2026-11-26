import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { StepDaySelect } from "./StepDaySelect";

const edition = {
	id: "e1",
	name: "Férias Natal 2026",
	startDate: "2026-12-16",
	endDate: "2026-12-18",
	maxCapacity: null,
	enrollmentCount: 0,
	dailyPrograms: [],
} as unknown as FeriasDesportivasEdition;

function renderStep(observations: string | null) {
	return render(
		<StepDaySelect
			editions={[{ ...edition, observations }]}
			isAdccaAthlete={false}
			selectedEditionId={null}
			setSelectedEditionId={() => {}}
			selectedDays={[]}
			setSelectedDays={() => {}}
			onBack={() => {}}
			onNext={() => {}}
		/>,
	);
}

describe("StepDaySelect edition notes", () => {
	afterEach(cleanup);

	it("shows the admin's observations on the edition", () => {
		renderStep("Levar fato de banho e toalha.");
		expect(screen.getByText("Levar fato de banho e toalha.")).toBeTruthy();
	});

	it("shows nothing extra when the edition has none", () => {
		renderStep(null);
		expect(screen.queryByText(/fato de banho/)).toBeNull();
	});
});
