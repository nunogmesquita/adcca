import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColoniasEnrollmentPage } from "./ColoniasEnrollmentPage";

vi.mock("@/api/colonias", () => ({
	fetchOpenColoniasEditions: vi.fn().mockResolvedValue([]),
	submitColoniasEnrollment: vi.fn().mockResolvedValue({}),
}));

describe("ColoniasEnrollmentPage - persistence", () => {
	beforeEach(() => {
		sessionStorage.clear();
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

	it("does not restore step from sessionStorage on fresh mount", () => {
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
		sessionStorage.setItem("enrollment:colonias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<ColoniasEnrollmentPage />
			</MemoryRouter>,
		);

		// Should show the first step, not the persisted parent step
		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});

	it("does not restore success step from sessionStorage", () => {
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
		sessionStorage.setItem("enrollment:colonias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<ColoniasEnrollmentPage />
			</MemoryRouter>,
		);

		// Should fall back to childType (initial step)
		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});
});
