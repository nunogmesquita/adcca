import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeriasDesportivasEnrollmentPage } from "./FeriasDesportivasEnrollmentPage";

vi.mock("@/api/feriasDesportivas", () => ({
	fetchOpenFeriasDesportivasEditions: vi.fn().mockResolvedValue([]),
	submitFeriasDesportivasEnrollment: vi.fn().mockResolvedValue({}),
}));

describe("FeriasDesportivasEnrollmentPage - persistence", () => {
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
				<FeriasDesportivasEnrollmentPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});

	it("restores step and data from localStorage on mount", () => {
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
		localStorage.setItem("enrollment:ferias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<FeriasDesportivasEnrollmentPage />
			</MemoryRouter>,
		);

		// Parent step should be visible (has email field)
		expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
	});

	it("does not restore success step from localStorage", () => {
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
		localStorage.setItem("enrollment:ferias", JSON.stringify(stored));

		render(
			<MemoryRouter>
				<FeriasDesportivasEnrollmentPage />
			</MemoryRouter>,
		);

		// Should fall back to childType (initial step)
		expect(screen.getByText("Tipo de inscrição")).toBeInTheDocument();
	});
});
