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

const STEPPER = "Progresso da inscrição nas Férias Desportivas";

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

	it("keeps the steps while an edition is open", async () => {
		await renderPage();

		expect(screen.getByText("Escolha a edição")).toBeInTheDocument();
		expect(screen.getByRole("navigation", { name: STEPPER })).toBeInTheDocument();
		expect(screen.queryByText("Ainda não há uma edição aberta")).toBeNull();
		expect(screen.getByRole("link", { name: "← Voltar" })).toHaveAttribute("href", "/inscricoes");
	});

	it("greys every edition under the banner, without steps, when none is open", async () => {
		const closed = { ...openEdition, isOpen: false };
		vi.mocked(fetchAllFeriasDesportivasEditions).mockResolvedValueOnce([closed] as never);
		vi.mocked(fetchOpenFeriasDesportivasEditions).mockResolvedValueOnce([]);

		await renderPage();

		expect(screen.getByRole("heading", { name: "Edições" })).toBeInTheDocument();
		expect(screen.getByText("Ainda não há uma edição aberta")).toBeInTheDocument();
		expect(screen.getAllByRole("button", { name: /Inscrições fechadas/ })).toHaveLength(4);
		expect(screen.queryByRole("navigation", { name: STEPPER })).toBeNull();
	});

	it("shows only the banner when the season has no editions", async () => {
		vi.mocked(fetchAllFeriasDesportivasEditions).mockResolvedValueOnce([]);
		vi.mocked(fetchOpenFeriasDesportivasEditions).mockResolvedValueOnce([]);

		await renderPage();

		expect(screen.getByText("Ainda não há uma edição aberta")).toBeInTheDocument();
		expect(screen.queryByRole("heading", { name: "Edições" })).toBeNull();
		expect(screen.queryByRole("button", { name: /Inscrições fechadas/ })).toBeNull();
	});
});
