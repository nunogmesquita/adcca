import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeriasDesportivasEnrollmentPage } from "./FeriasDesportivasEnrollmentPage";

vi.mock("@/api/feriasDesportivas", () => ({
	fetchOpenFeriasDesportivasEditions: vi.fn().mockResolvedValue([]),
	fetchAllFeriasDesportivasEditions: vi.fn().mockResolvedValue([]),
	submitFeriasDesportivasEnrollment: vi.fn().mockResolvedValue({}),
	FERIAS_TYPES: ["SEPTEMBER", "CHRISTMAS", "EASTER", "SUMMER"],
	FERIAS_TYPE_LABELS: {
		SEPTEMBER: "Setembro",
		CHRISTMAS: "Natal",
		EASTER: "Páscoa",
		SUMMER: "Verão",
	},
}));

describe("FeriasDesportivasEnrollmentPage - persistence", () => {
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
				<FeriasDesportivasEnrollmentPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("Escolhe a edição")).toBeInTheDocument();
	});

	it("does not restore step from sessionStorage on fresh mount", () => {
		const stored = {
			step: "parent",
			isAdccaAthlete: false,
			childName: "Pedro",
			childBirthDate: "2017-08-15",
			parentName: "",
			parentEmail: "",
			parentPhone: "",
			selectedEditionId: null,
			tierSelections: [],
			observations: "",
		};
		sessionStorage.setItem("enrollment:ferias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<FeriasDesportivasEnrollmentPage />
			</MemoryRouter>,
		);

		// Should show the first step (edition cards), not the persisted parent step
		expect(screen.getByText("Escolhe a edição")).toBeInTheDocument();
	});

	it("does not restore success step from sessionStorage", () => {
		const stored = {
			step: "success",
			isAdccaAthlete: false,
			childName: "Pedro",
			childBirthDate: "2017-08-15",
			parentName: "",
			parentEmail: "",
			parentPhone: "",
			selectedEditionId: null,
			tierSelections: [],
			observations: "",
		};
		sessionStorage.setItem("enrollment:ferias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<FeriasDesportivasEnrollmentPage />
			</MemoryRouter>,
		);

		// Should fall back to editionCards (initial step)
		expect(screen.getByText("Escolhe a edição")).toBeInTheDocument();
	});
});
