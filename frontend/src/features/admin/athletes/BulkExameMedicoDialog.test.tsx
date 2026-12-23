import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AthletesPage } from "./AthletesPage";
import {
	expectAthleteCheckboxesChecked,
	findAthleteCheckbox,
	makeDetail,
	makeListItem,
	mockFetchAthleteById,
	mockFetchAthletes,
	mockNavigate,
	openDocumentsMenuItem,
} from "./bulkDialog.test-utils";

// ─── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("react-router", async (importOriginal) => ({
	...(await importOriginal<typeof import("react-router")>()),
	useNavigate: () => mockNavigate,
	useSearchParams: () => [new URLSearchParams()],
}));

const mockPrintExameMedicoBulk = vi.fn().mockResolvedValue(undefined);
const mockDownloadExameMedicoZip = vi.fn().mockResolvedValue(undefined);
vi.mock("@/utils/fillExameMedico", () => ({
	printExameMedicoBulk: (...args: unknown[]) => mockPrintExameMedicoBulk(...args),
	downloadExameMedicoZip: (...args: unknown[]) => mockDownloadExameMedicoZip(...args),
	isEligibleForExameMedico: (birthDate: string) => {
		// Deterministic: treat any birthDate year <= 2020 as age >= 6
		const year = Number(birthDate.split("-")[0]);
		return year <= 2020;
	},
}));

// Also mock fillModelo2 to avoid import side effects
vi.mock("@/utils/fillModelo2", () => ({
	printModelo2Bulk: vi.fn().mockResolvedValue(undefined),
	downloadModelo2Zip: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/api/admin", () => ({
	deleteAthlete: vi.fn(),
	fetchAthletes: (...args: unknown[]) => mockFetchAthletes(...args),
	fetchAthleteById: (...args: unknown[]) => mockFetchAthleteById(...args),
	createAthlete: vi.fn(),
}));

vi.mock("@/api/athletes", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s-1", name: "2026/2027", active: true }]),
}));

// ─── Fixtures ────────────────────────────────────────────────────────────────

// year 2015 → eligible (≤ 2020)
const ATHLETE_A = makeListItem({ id: "a1", name: "Atleta A", activeSports: ["Futsal"] });
// year 2015 → eligible
const ATHLETE_B = makeListItem({ id: "a2", name: "Atleta B", activeSports: ["Voleibol"] });
// year 2022 → NOT eligible (> 2020)
const TOO_YOUNG = makeListItem({
	id: "a3",
	name: "Atleta Novo",
	birthDate: "2022-01-01",
	activeSports: ["Futsal"],
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function openDialog(athletes = [ATHLETE_A, ATHLETE_B]) {
	mockFetchAthletes.mockResolvedValue(athletes);
	render(<AthletesPage />, { wrapper: MemoryRouter });
	await screen.findByText("Documentos");
	await openDocumentsMenuItem("Exame médico");
	expect(await screen.findByText("Exame médico — Atletas")).toBeInTheDocument();
}

/** Reads the "(N)" count shown next to the Exame médico Documentos dropdown item. */
async function exameMedicoMenuCount(): Promise<string | null> {
	await userEvent.click(screen.getByText("Documentos"));
	const row = screen.getByText("Exame médico").closest("button");
	const count = row?.querySelector("span:last-child")?.textContent ?? null;
	await userEvent.click(screen.getByText("Documentos")); // close menu again
	return count;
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

	// ── Menu item visibility ────────────────────────────────────────────────

	it("shows 'Exame médico' menu item with correct eligible count", async () => {
		mockFetchAthletes.mockResolvedValue([ATHLETE_A, ATHLETE_B]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		await screen.findByText("Documentos");
		expect(await exameMedicoMenuCount()).toBe("(2)");
	});

	it("hides 'Exame médico' menu item when no athlete is eligible", async () => {
		mockFetchAthletes.mockResolvedValue([TOO_YOUNG]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Atleta Novo")).toBeInTheDocument();
		await userEvent.click(screen.getByText("Documentos"));
		expect(screen.queryByText(/Exame médico/)).not.toBeInTheDocument();
	});

	it("only counts eligible athletes (≥6) in menu item label", async () => {
		mockFetchAthletes.mockResolvedValue([ATHLETE_A, TOO_YOUNG]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		await screen.findByText("Documentos");
		expect(await exameMedicoMenuCount()).toBe("(1)");
	});

	it("leaves out an athlete who plays neither futsal nor voleibol", async () => {
		const chess = makeListItem({ id: "a4", name: "Atleta Xadrez", activeSports: ["Xadrez"] });
		mockFetchAthletes.mockResolvedValue([ATHLETE_A, chess]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		await screen.findByText("Documentos");
		expect(await exameMedicoMenuCount()).toBe("(1)");
	});

	// ── Rendering ──────────────────────────────────────────────────────────

	it("renders dialog with title and subtitle", async () => {
		await openDialog();
		expect(screen.getByText("Exame médico — Atletas")).toBeInTheDocument();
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
		expect(screen.getByRole("checkbox", { name: /Selecionar todos/ })).toBeChecked();
		expectAthleteCheckboxesChecked(true);
	});

	it("deselects all when 'Selecionar todos' is unchecked", async () => {
		const user = userEvent.setup();
		await openDialog();
		await user.click(screen.getByRole("checkbox", { name: /Selecionar todos/ }));
		expectAthleteCheckboxesChecked(false);
	});

	it("re-selects all when 'Selecionar todos' clicked again after deselecting", async () => {
		const user = userEvent.setup();
		await openDialog();
		const selectAll = screen.getByRole("checkbox", { name: /Selecionar todos/ });
		await user.click(selectAll);
		await user.click(selectAll);
		expectAthleteCheckboxesChecked(true);
	});

	it("toggles individual athlete checkbox", async () => {
		const user = userEvent.setup();
		await openDialog();
		const athlete = findAthleteCheckbox("Atleta A");
		expect(athlete).toBeChecked();
		await user.click(athlete!);
		expect(athlete).not.toBeChecked();
	});

	// ── Global action buttons ──────────────────────────────────────────────

	async function openDialogWithNoneSelected() {
		const user = userEvent.setup();
		await openDialog();
		await user.click(screen.getByRole("checkbox", { name: /Selecionar todos/ }));
		return user;
	}

	it("'Imprimir seleção' and download buttons disabled when nothing selected", async () => {
		await openDialogWithNoneSelected();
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

	async function printSingleAthlete() {
		const user = userEvent.setup();
		await openDialog([ATHLETE_A]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(mockPrintExameMedicoBulk).toHaveBeenCalledTimes(1));
		return user;
	}

	it("'Imprimir seleção' calls printExameMedicoBulk with selected athletes and closes", async () => {
		await printSingleAthlete();
		expect(mockPrintExameMedicoBulk).toHaveBeenCalledWith(
			expect.arrayContaining([expect.objectContaining({ athleteName: "Atleta A" })]),
		);
		await waitFor(() =>
			expect(screen.queryByText("Exame médico — Atletas")).not.toBeInTheDocument(),
		);
	});

	it("passes correct athlete data (birthDate, cc) to printExameMedicoBulk", async () => {
		await printSingleAthlete();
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

	async function triggerLoadingState() {
		let resolveDetail!: (v: unknown) => void;
		mockFetchAthleteById.mockReturnValue(
			new Promise((res) => {
				resolveDetail = res;
			}),
		);
		const user = userEvent.setup();
		await openDialog([ATHLETE_A]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		return { user, resolve: () => resolveDetail(makeDetail("a1", "Atleta A")) };
	}

	it("shows progress indicator while processing", async () => {
		const { resolve } = await triggerLoadingState();
		expect(await screen.findByText(/A processar/)).toBeInTheDocument();
		resolve();
		await waitFor(() => expect(screen.queryByText(/A processar/)).not.toBeInTheDocument());
	});

	// ── Close ──────────────────────────────────────────────────────────────

	it("closes when 'Fechar' is clicked", async () => {
		const user = userEvent.setup();
		await openDialog();
		await user.click(screen.getByRole("button", { name: "Fechar" }));
		expect(screen.queryByText("Exame médico — Atletas")).not.toBeInTheDocument();
	});

	it("'Fechar' is disabled while loading", async () => {
		const { resolve } = await triggerLoadingState();
		await waitFor(() => expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled());
		resolve();
	});

	// ── Filter count updates with active filters ───────────────────────────

	it("count updates when search filter hides eligible athletes", async () => {
		const user = userEvent.setup();
		mockFetchAthletes.mockResolvedValue([ATHLETE_A, ATHLETE_B]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		await screen.findByText("Documentos");
		expect(await exameMedicoMenuCount()).toBe("(2)");
		const searchInput = screen.getByPlaceholderText("Pesquisar por nome do atleta ou EE");
		await user.type(searchInput, "Atleta A");
		await waitFor(async () => expect(await exameMedicoMenuCount()).toBe("(1)"));
	});
});
