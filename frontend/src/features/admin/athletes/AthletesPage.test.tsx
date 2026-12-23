import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AthletesPage } from "./AthletesPage";

const mockNavigate = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("react-router", async (importOriginal) => ({
	...(await importOriginal<typeof import("react-router")>()),
	useNavigate: () => mockNavigate,
	useSearchParams: () => [mockSearchParams],
}));

vi.mock("@/utils/fillModelo2", () => ({
	printModelo2Bulk: vi.fn().mockResolvedValue(undefined),
	downloadModelo2Zip: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/utils/fillExameMedico", () => ({
	printExameMedicoBulk: vi.fn().mockResolvedValue(undefined),
	downloadExameMedicoZip: vi.fn().mockResolvedValue(undefined),
	isEligibleForExameMedico: () => true,
}));

vi.mock("@/api/admin", () => ({
	deleteAthlete: vi.fn(),
	fetchAthletes: vi.fn().mockResolvedValue([
		{
			id: "ath-1",
			name: "Tomás Ferreira",
			birthDate: "2017-03-12",
			gender: "M",
			schoolYear: "ANO_4",
			phone: null,
			isCaldinhasStudent: true,
			parentName: "Ana Ferreira",
			parentEmail: "ana@email.com",
			enrollmentCount: 2,
			activeSports: ["Futsal", "Xadrez"],
			siblingCount: 1,
			futsalLevel: null,
			totalMonthlyFee: null,
		},
		{
			id: "ath-2",
			name: "Inês Costa",
			birthDate: "2013-04-19",
			gender: "F",
			schoolYear: "ANO_8",
			phone: "913222333",
			isCaldinhasStudent: false,
			parentName: "Marta Costa",
			parentEmail: "marta@email.com",
			enrollmentCount: 1,
			activeSports: ["Voleibol"],
			siblingCount: 0,
			futsalLevel: null,
			totalMonthlyFee: null,
			ccStatus: "EXPIRING",
		},
		{
			id: "ath-3",
			name: "Carolina Almeida",
			birthDate: "2018-12-05",
			gender: "F",
			schoolYear: "ANO_3",
			phone: null,
			isCaldinhasStudent: true,
			parentName: "Pedro Almeida",
			parentEmail: "pedro@email.com",
			enrollmentCount: 0,
			activeSports: [],
			siblingCount: 0,
			futsalLevel: null,
			totalMonthlyFee: null,
		},
	]),
	createAthlete: vi.fn(),
}));

vi.mock("@/api/athletes", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s-1", name: "2026/2027", active: true }]),
}));

describe("AdminAthletes", () => {
	afterEach(() => {
		cleanup();
		mockSearchParams = new URLSearchParams();
		localStorage.clear();
	});

	it("switches to the archived athletes, listed with a badge", async () => {
		const { fetchAthletes } = await import("@/api/athletes");
		vi.mocked(fetchAthletes)
			.mockResolvedValueOnce([])
			.mockResolvedValueOnce([
				{
					id: "ath-9",
					name: "Rui Arquivado",
					birthDate: "2014-01-01",
					gender: "M",
					schoolYear: null,
					phone: null,
					isCaldinhasStudent: false,
					parentName: "Rosa",
					parentEmail: "rosa@email.com",
					enrollmentCount: 0,
					activeSports: [],
					siblingCount: 0,
					futsalLevel: null,
					totalMonthlyFee: null,
					status: "ARCHIVED",
					deletedAt: "2026-10-01T00:00:00Z",
				},
			]);
		const user = userEvent.setup();
		render(<AthletesPage />, { wrapper: MemoryRouter });

		await user.click(await screen.findByRole("button", { name: "Mostrar arquivados" }));

		expect(await screen.findByText("Rui Arquivado")).toBeInTheDocument();
		expect(screen.getAllByText("Arquivado").length).toBeGreaterThanOrEqual(1);
		expect(fetchAthletes).toHaveBeenLastCalledWith("2026/2027", true);
	});

	it("should render athlete names and parent names", async () => {
		render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		});

		expect(screen.getByText("Inês Costa")).toBeInTheDocument();
		expect(screen.getByText("Carolina Almeida")).toBeInTheDocument();
		expect(screen.getByText("Ana Ferreira")).toBeInTheDocument();
		expect(screen.getByText("Marta Costa")).toBeInTheDocument();
		expect(screen.getByText("Pedro Almeida")).toBeInTheDocument();
	});

	it("should display active sports as badges", async () => {
		render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		});

		// Sports appear in filter dropdown AND as table badges
		expect(screen.getAllByText("Futsal").length).toBeGreaterThanOrEqual(2);
		expect(screen.getAllByText("Xadrez").length).toBeGreaterThanOrEqual(2);
		expect(screen.getAllByText("Voleibol").length).toBeGreaterThanOrEqual(2);
	});

	it("should filter athletes by search text", async () => {
		const user = userEvent.setup();
		const { container } = render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getAllByText("Tomás Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		const searchInputs = container.querySelectorAll(
			"input[placeholder='Pesquisar por nome do atleta ou EE']",
		);
		await user.type(searchInputs[0] as HTMLInputElement, "Inês");

		await waitFor(() => {
			// After filtering, the first table should only show Inês
			const tables = container.querySelectorAll("table");
			const firstTable = tables[0] as HTMLTableElement;
			expect(firstTable.textContent).toContain("Inês Costa");
			expect(firstTable.textContent).not.toContain("Tomás Ferreira");
		});
	});

	it("should filter athletes by gender", async () => {
		const user = userEvent.setup();
		const { container } = render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getAllByText("Tomás Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		const genderSelects = container.querySelectorAll("select#filter-gender");
		await user.selectOptions(genderSelects[0] as HTMLSelectElement, "F");

		await waitFor(() => {
			const tables = container.querySelectorAll("table");
			const firstTable = tables[0] as HTMLTableElement;
			expect(firstTable.textContent).toContain("Inês Costa");
			expect(firstTable.textContent).not.toContain("Tomás Ferreira");
		});
	});

	it("pre-selects the CC filter from ?cc=alert", async () => {
		mockSearchParams = new URLSearchParams("cc=alert");
		const { container } = render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			const firstTable = container.querySelectorAll("table")[0] as HTMLTableElement;
			expect(firstTable.textContent).toContain("Inês Costa");
			expect(firstTable.textContent).not.toContain("Tomás Ferreira");
		});
	});

	it("should show empty message when no athletes match filters", async () => {
		const user = userEvent.setup();
		render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getAllByText("Tomás Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		const searchInput = screen.getByPlaceholderText("Pesquisar por nome do atleta ou EE");
		await user.type(searchInput, "ZZZZZ");

		await waitFor(() => {
			expect(
				screen.getAllByText("Nenhum resultado com os filtros aplicados.").length,
			).toBeGreaterThanOrEqual(1);
		});
	});

	it("links each row to the athlete's page", async () => {
		render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getAllByText("Tomás Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		const cell = screen.getByText("Tomás Ferreira").closest("td") as HTMLElement;
		expect(cell.querySelector("a")).toHaveAttribute(
			"href",
			"/admin/atletas/ath-1?epoca=2026%2F2027",
		);
	});

	it("shows the athletes as photos, each linking to their page", async () => {
		const user = userEvent.setup();
		render(<AthletesPage />, { wrapper: MemoryRouter });
		await waitFor(() => {
			expect(screen.getAllByText("Tomás Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getByRole("radio", { name: "Vista em fotos" }));

		expect(screen.queryByRole("table")).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Tomás Ferreira/ })).toHaveAttribute(
			"href",
			"/admin/atletas/ath-1?epoca=2026%2F2027",
		);
	});

	it("opens on the photos when that was the last view chosen", async () => {
		localStorage.setItem("adcca.listView.athletes", "photos");
		render(<AthletesPage />, { wrapper: MemoryRouter });

		expect(await screen.findByRole("link", { name: /Tomás Ferreira/ })).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "Vista em fotos" })).toBeChecked();
	});

	it("should show create form when Novo atleta is clicked", async () => {
		const user = userEvent.setup();
		render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getAllByText("Tomás Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getByRole("button", { name: "Novo atleta" }));
		expect(screen.getByText("Novo atleta")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Voltar aos atletas" })).toBeInTheDocument();
	});

	it("should default the season selector to the active season", async () => {
		render(<AthletesPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		});

		const seasonSelect = screen.getByLabelText("Selecionar época") as HTMLSelectElement;
		expect(seasonSelect.value).toBe("2026/2027");
	});
});
