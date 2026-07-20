import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAthletes } from "./AdminAthletes";

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockNavigate = vi.fn();
vi.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }));

const mockPrintExameMedicoBulk = vi.fn().mockResolvedValue(undefined);
const mockDownloadExameMedicoZip = vi.fn().mockResolvedValue(undefined);
vi.mock("../../utils/fillExameMedico", () => ({
	printExameMedicoBulk: (...args: unknown[]) => mockPrintExameMedicoBulk(...args),
	downloadExameMedicoZip: (...args: unknown[]) => mockDownloadExameMedicoZip(...args),
	isEligibleForExameMedico: (birthDate: string) => {
		// Deterministic: treat any birthDate year <= 2020 as age >= 6
		const year = Number(birthDate.split("-")[0]);
		return year <= 2020;
	},
}));

// Also mock fillModelo2 to avoid import side effects
vi.mock("../../utils/fillModelo2", () => ({
	printModelo2Bulk: vi.fn().mockResolvedValue(undefined),
	downloadModelo2Zip: vi.fn().mockResolvedValue(undefined),
}));

const mockFetchAthleteById = vi.fn();
const mockFetchAthletes = vi.fn();
vi.mock("../../api/admin", () => ({
	fetchAthletes: (...args: unknown[]) => mockFetchAthletes(...args),
	fetchAthleteById: (...args: unknown[]) => mockFetchAthleteById(...args),
	createAthlete: vi.fn(),
}));

// ─── Fixtures ────────────────────────────────────────────────────────────────

/** birthDate 2015-01-01 → age >= 6 (year 2015 <= 2020) */
function makeListItem(overrides: {
	id: string;
	name: string;
	birthDate?: string;
	activeSports?: string[];
}) {
	return {
		birthDate: "2015-01-01",
		gender: "M",
		schoolYear: null,
		phone: null,
		isCaldinhasStudent: false,
		parentName: "Parent",
		parentEmail: "parent@email.com",
		enrollmentCount: 1,
		siblingCount: 0,
		futsalLevel: null,
		activeSports: [],
		totalMonthlyFee: null,
		...overrides,
	};
}

function makeDetail(id: string, name: string) {
	return {
		id,
		name,
		birthDate: "2015-01-01",
		gender: "M",
		schoolYear: null,
		phone: null,
		nif: null,
		cc: null,
		ccValidity: null,
		niss: null,
		healthNumber: null,
		address: null,
		zipCode: null,
		city: null,
		height: null,
		weight: null,
		isCaldinhasStudent: false,
		parent: {
			id: "p1",
			name: "Parent Name",
			email: "parent@email.com",
			phone: null,
			nif: null,
			cc: null,
			relation: "PAI",
			whatsAppConsent: false,
		},
		siblings: [],
		enrollmentHistory: [],
		documents: [],
		createdAt: "2024-01-01T00:00:00",
	};
}

// year 2015 → eligible (≤ 2020)
const ATHLETE_A = makeListItem({ id: "a1", name: "Atleta A" });
// year 2015 → eligible
const ATHLETE_B = makeListItem({ id: "a2", name: "Atleta B" });
// year 2022 → NOT eligible (> 2020)
const TOO_YOUNG = makeListItem({ id: "a3", name: "Atleta Novo", birthDate: "2022-01-01" });

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function openDialog(athletes = [ATHLETE_A, ATHLETE_B]) {
	mockFetchAthletes.mockResolvedValue(athletes);
	render(<AdminAthletes />);
	await waitFor(() => expect(screen.getByText(/Exame Médico \(\d+\)/)).toBeInTheDocument());
	await userEvent.click(screen.getByText(/Exame Médico \(\d+\)/));
	await waitFor(() => expect(screen.getByText("Exame Médico — Atletas")).toBeInTheDocument());
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("BulkExameMedicoDialog", () => {
	beforeEach(() => {
		mockFetchAthleteById.mockImplementation((id: string) => {
			const map: Record<string, ReturnType<typeof makeDetail>> = {
				a1: makeDetail("a1", "Atleta A"),
				a2: makeDetail("a2", "Atleta B"),
				a3: makeDetail("a3", "Atleta Novo"),
			};
			return Promise.resolve(map[id]);
		});
	});

	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	// ── Button visibility ──────────────────────────────────────────────────

	it("shows 'Exame Médico (N)' button with correct eligible count", async () => {
		mockFetchAthletes.mockResolvedValue([ATHLETE_A, ATHLETE_B]);
		render(<AdminAthletes />);
		await waitFor(() => expect(screen.getByText("Exame Médico (2)")).toBeInTheDocument());
	});

	it("does not show 'Exame Médico' button when no eligible athletes exist", async () => {
		mockFetchAthletes.mockResolvedValue([TOO_YOUNG]);
		render(<AdminAthletes />);
		await waitFor(() => expect(screen.getByText("Atleta Novo")).toBeInTheDocument());
		expect(screen.queryByText(/Exame Médico/)).not.toBeInTheDocument();
	});

	it("only counts eligible athletes (≥6) in button label", async () => {
		mockFetchAthletes.mockResolvedValue([ATHLETE_A, TOO_YOUNG]);
		render(<AdminAthletes />);
		await waitFor(() => expect(screen.getByText("Exame Médico (1)")).toBeInTheDocument());
	});

	// ── Rendering ──────────────────────────────────────────────────────────

	it("renders dialog with title and subtitle", async () => {
		await openDialog();
		expect(screen.getByText("Exame Médico — Atletas")).toBeInTheDocument();
		expect(screen.getByText(/Selecione os atletas/)).toBeInTheDocument();
	});

	it("shows athlete names in the list", async () => {
		await openDialog();
		expect(screen.getAllByText("Atleta A").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Atleta B").length).toBeGreaterThanOrEqual(1);
	});

	it("shows 'Selecionar todos (N)' with correct count", async () => {
		await openDialog([ATHLETE_A, ATHLETE_B]);
		expect(screen.getByText("Selecionar todos (2)")).toBeInTheDocument();
	});

	// ── Checkbox state ─────────────────────────────────────────────────────

	it("starts with all athletes selected", async () => {
		await openDialog();
		const dialog = screen.getByText("Exame Médico — Atletas").closest(".fixed") as HTMLElement;
		const checkboxes = dialog.querySelectorAll<HTMLInputElement>("input[type='checkbox']");
		// all checkboxes (including select-all) should be checked
		for (const cb of checkboxes) {
			expect(cb.checked).toBe(true);
		}
	});

	it("deselects all when 'Selecionar todos' is unchecked", async () => {
		const user = userEvent.setup();
		await openDialog();
		const selectAll = screen.getByRole("checkbox", { name: /Selecionar todos/ });
		await user.click(selectAll);
		const athleteCheckboxes = screen
			.getAllByRole("checkbox")
			.filter((cb) => cb.closest("label")?.textContent?.match(/^Atleta /));
		for (const cb of athleteCheckboxes) {
			expect(cb).not.toBeChecked();
		}
	});

	it("re-selects all when 'Selecionar todos' clicked again after deselecting", async () => {
		const user = userEvent.setup();
		await openDialog();
		const selectAll = screen.getByRole("checkbox", { name: /Selecionar todos/ });
		await user.click(selectAll);
		await user.click(selectAll);
		const athleteCheckboxes = screen
			.getAllByRole("checkbox")
			.filter((cb) => cb.closest("label")?.textContent?.match(/^Atleta /));
		for (const cb of athleteCheckboxes) {
			expect(cb).toBeChecked();
		}
	});

	it("toggles individual athlete checkbox", async () => {
		const user = userEvent.setup();
		await openDialog();
		const cbA = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta A");
		expect(cbA).toBeChecked();
		await user.click(cbA!);
		expect(cbA).not.toBeChecked();
	});

	// ── Global action buttons ──────────────────────────────────────────────

	it("'Imprimir seleção' and download buttons disabled when nothing selected", async () => {
		const user = userEvent.setup();
		await openDialog();
		const selectAll = screen.getByRole("checkbox", { name: /Selecionar todos/ });
		await user.click(selectAll);
		expect(screen.getByRole("button", { name: "Imprimir seleção" })).toBeDisabled();
		expect(screen.getByRole("button", { name: /ZIP seleção|PDF seleção/ })).toBeDisabled();
	});

	it("shows 'PDF seleção' when one athlete selected", async () => {
		const user = userEvent.setup();
		await openDialog([ATHLETE_A, ATHLETE_B]);
		const cbB = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta B");
		await user.click(cbB!);
		expect(screen.getByRole("button", { name: "PDF seleção" })).toBeInTheDocument();
	});

	it("shows 'ZIP seleção' when multiple athletes selected", async () => {
		await openDialog([ATHLETE_A, ATHLETE_B]);
		expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeInTheDocument();
	});

	// ── Print actions ──────────────────────────────────────────────────────

	it("'Imprimir seleção' calls printExameMedicoBulk with selected athletes and closes", async () => {
		const user = userEvent.setup();
		await openDialog([ATHLETE_A]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(mockPrintExameMedicoBulk).toHaveBeenCalledTimes(1));
		expect(mockPrintExameMedicoBulk).toHaveBeenCalledWith(
			expect.arrayContaining([expect.objectContaining({ athleteName: "Atleta A" })]),
		);
		await waitFor(() =>
			expect(screen.queryByText("Exame Médico — Atletas")).not.toBeInTheDocument(),
		);
	});

	it("passes correct athlete data (birthDate, cc) to printExameMedicoBulk", async () => {
		const user = userEvent.setup();
		await openDialog([ATHLETE_A]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(mockPrintExameMedicoBulk).toHaveBeenCalledTimes(1));
		const [dataList] = mockPrintExameMedicoBulk.mock.calls[0] as [
			{ athleteName: string; birthDate: string }[],
		];
		expect(dataList[0]?.birthDate).toBe("2015-01-01");
	});

	// ── Download actions ───────────────────────────────────────────────────

	it("'ZIP seleção' calls downloadExameMedicoZip with all selected athletes", async () => {
		const user = userEvent.setup();
		await openDialog([ATHLETE_A, ATHLETE_B]);
		await user.click(screen.getByRole("button", { name: "ZIP seleção" }));
		await waitFor(() => expect(mockDownloadExameMedicoZip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadExameMedicoZip.mock.calls[0] as [
			{ filename: string }[],
			string,
		];
		expect(entries).toHaveLength(2);
		expect(zipName).toBe("exame_medico.zip");
	});

	it("passes correct filenames to downloadExameMedicoZip", async () => {
		const user = userEvent.setup();
		await openDialog([ATHLETE_A]);
		await user.click(screen.getByRole("button", { name: "PDF seleção" }));
		await waitFor(() => expect(mockDownloadExameMedicoZip).toHaveBeenCalledTimes(1));
		const [entries] = mockDownloadExameMedicoZip.mock.calls[0] as [{ filename: string }[]];
		expect(entries[0]?.filename).toBe("exame_medico_Atleta_A.pdf");
	});

	// ── Progress indicator ─────────────────────────────────────────────────

	it("shows progress indicator while processing", async () => {
		let resolveDetail!: (v: unknown) => void;
		mockFetchAthleteById.mockReturnValue(
			new Promise((res) => {
				resolveDetail = res;
			}),
		);
		const user = userEvent.setup();
		await openDialog([ATHLETE_A]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(screen.getByText(/A processar/)).toBeInTheDocument());
		resolveDetail(makeDetail("a1", "Atleta A"));
		await waitFor(() => expect(screen.queryByText(/A processar/)).not.toBeInTheDocument());
	});

	// ── Close ──────────────────────────────────────────────────────────────

	it("closes when 'Fechar' is clicked", async () => {
		const user = userEvent.setup();
		await openDialog();
		await user.click(screen.getByRole("button", { name: "Fechar" }));
		expect(screen.queryByText("Exame Médico — Atletas")).not.toBeInTheDocument();
	});

	it("'Fechar' is disabled while loading", async () => {
		let resolveDetail!: (v: unknown) => void;
		mockFetchAthleteById.mockReturnValue(
			new Promise((res) => {
				resolveDetail = res;
			}),
		);
		const user = userEvent.setup();
		await openDialog([ATHLETE_A]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled());
		resolveDetail(makeDetail("a1", "Atleta A"));
	});

	// ── Filter count updates with active filters ───────────────────────────

	it("count updates when search filter hides eligible athletes", async () => {
		const user = userEvent.setup();
		mockFetchAthletes.mockResolvedValue([ATHLETE_A, ATHLETE_B]);
		render(<AdminAthletes />);
		await waitFor(() => expect(screen.getByText("Exame Médico (2)")).toBeInTheDocument());
		const searchInput = screen.getByPlaceholderText("Nome do atleta ou EE...");
		await user.type(searchInput, "Atleta A");
		await waitFor(() => expect(screen.getByText("Exame Médico (1)")).toBeInTheDocument());
	});
});
