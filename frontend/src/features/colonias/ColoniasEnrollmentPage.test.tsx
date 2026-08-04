import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColoniasEnrollmentPage } from "./ColoniasEnrollmentPage";

vi.mock("@/api/colonias", () => ({
	fetchOpenColoniaEditions: vi.fn().mockResolvedValue([]),
	submitColoniaEnrollment: vi.fn().mockResolvedValue({}),
}));

describe("ColoniasEnrollmentPage - persistence", () => {
	beforeEach(() => {
		localStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders at initial step when no persisted data", () => {
		render(
			<MemoryRouter>
				<ColoniasEnrollmentPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});

	it("restores step and data from localStorage on mount", () => {
		const stored = {
			step: "parent",
			isAdccaAthlete: false,
			childName: "Maria",
			childBirthDate: "2016-05-10",
			schoolYear: "ANO_3",
			parentName: "",
			parentEmail: "",
			parentPhone: "",
			selectedEditionId: null,
			observations: "",
		};
		localStorage.setItem("enrollment:colonias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<ColoniasEnrollmentPage />
			</MemoryRouter>,
		);

		// Parent step should be visible (has email field)
		expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
	});

	it("does not restore success step from localStorage", () => {
		const stored = {
			step: "success",
			isAdccaAthlete: false,
			childName: "Maria",
			childBirthDate: "2016-05-10",
			schoolYear: "",
			parentName: "",
			parentEmail: "",
			parentPhone: "",
			selectedEditionId: null,
			observations: "",
		};
		localStorage.setItem("enrollment:colonias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<ColoniasEnrollmentPage />
			</MemoryRouter>,
		);

		// Should fall back to childType (initial step)
		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});
});
