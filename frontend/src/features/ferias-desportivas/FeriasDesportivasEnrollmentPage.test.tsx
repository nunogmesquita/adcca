import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	fetchAllFeriasDesportivasEditions,
	fetchOpenFeriasDesportivasEditions,
} from "@/api/feriasDesportivas";
import { FeriasDesportivasEnrollmentPage } from "./FeriasDesportivasEnrollmentPage";

const openEdition = vi.hoisted(() => ({
	id: "e1",
	type: "SUMMER",
	isOpen: true,
	startDate: "2027-07-01",
	endDate: "2027-07-31",
}));

vi.mock("@/api/feriasDesportivas", () => ({
	fetchOpenFeriasDesportivasEditions: vi.fn().mockResolvedValue([openEdition]),
	fetchAllFeriasDesportivasEditions: vi.fn().mockResolvedValue([openEdition]),
	submitFeriasDesportivasEnrollment: vi.fn().mockResolvedValue({}),
	FERIAS_TYPES: ["SEPTEMBER", "CHRISTMAS", "EASTER", "SUMMER"],
	FERIAS_TYPE_LABELS: {
		SEPTEMBER: "Setembro",
		CHRISTMAS: "Natal",
		EASTER: "Páscoa",
		SUMMER: "Verão",
	},
}));

async function renderPage() {
	render(
		<MemoryRouter>
			<FeriasDesportivasEnrollmentPage />
		</MemoryRouter>,
	);
	await act(async () => {});
}

describe("FeriasDesportivasEnrollmentPage - persistence", () => {
	beforeEach(() => {
		sessionStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders at initial step when no persisted data", async () => {
		await renderPage();

		expect(screen.getByText("Escolha a edição")).toBeInTheDocument();
	});

	it("does not restore step from sessionStorage on fresh mount", async () => {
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

		await renderPage();

		// Should show the first step (edition cards), not the persisted parent step
		expect(screen.getByText("Escolha a edição")).toBeInTheDocument();
	});

	it("does not restore success step from sessionStorage", async () => {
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

		await renderPage();

		// Should fall back to editionCards (initial step)
		expect(screen.getByText("Escolha a edição")).toBeInTheDocument();
	});
});

describe("FeriasDesportivasEnrollmentPage - editions", () => {
	afterEach(cleanup);

	it("shows neither the cards nor the banner until the editions are known", () => {
		vi.mocked(fetchAllFeriasDesportivasEditions).mockReturnValueOnce(new Promise(() => {}));

		render(
			<MemoryRouter>
				<FeriasDesportivasEnrollmentPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
		expect(screen.queryByText("Escolha a edição")).toBeNull();
		expect(screen.queryByText("Inscrições fechadas")).toBeNull();
	});

	it("reports a failure when either request fails, and can retry", async () => {
		vi.mocked(fetchOpenFeriasDesportivasEditions).mockRejectedValueOnce(new Error("offline"));

		await renderPage();

		expect(screen.queryByText("Escolha a edição")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(await screen.findByText("Escolha a edição")).toBeInTheDocument();
	});
});
