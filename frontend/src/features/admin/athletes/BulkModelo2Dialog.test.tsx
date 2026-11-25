import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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

const mockPrintModelo2Bulk = vi.fn().mockResolvedValue(undefined);
const mockDownloadModelo2Zip = vi.fn().mockResolvedValue(undefined);
vi.mock("@/utils/fillModelo2", () => ({
	printModelo2Bulk: (...args: unknown[]) => mockPrintModelo2Bulk(...args),
	downloadModelo2Zip: (...args: unknown[]) => mockDownloadModelo2Zip(...args),
}));

vi.mock("@/utils/fillExameMedico", () => ({
	printExameMedicoBulk: vi.fn().mockResolvedValue(undefined),
	downloadExameMedicoZip: vi.fn().mockResolvedValue(undefined),
	isEligibleForExameMedico: () => true,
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

const PETIZ = makeListItem({
	id: "a1",
	name: "Atleta Petiz",
	futsalLevel: "Petizes",
	activeSports: ["Futsal"],
});
const BENJAMIM = makeListItem({
	id: "a2",
	name: "Atleta Benjamim",
	futsalLevel: "Benjamins",
	activeSports: ["Futsal"],
});
const INICIADO = makeListItem({
	id: "a3",
	name: "Atleta Iniciado",
	futsalLevel: "Iniciados",
	activeSports: ["Futsal"],
});
const NO_LEVEL = makeListItem({
	id: "a4",
	name: "Atleta Sem Nível",
	futsalLevel: null,
	activeSports: ["Futsal"],
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function openDialog(athletes = [PETIZ, BENJAMIM]) {
	mockFetchAthletes.mockResolvedValue(athletes);
	render(<AthletesPage />, { wrapper: MemoryRouter });
	expect(await screen.findByText("Documentos")).toBeInTheDocument();
	await openDocumentsMenuItem("Modelo 2 Futsal");
	expect(await screen.findByText("Modelo 2 — Atletas Futsal")).toBeInTheDocument();
}

/** Reads the "(N)" count shown next to a Documentos dropdown item's label. */
async function modelo2MenuCount(): Promise<string | null> {
	await userEvent.click(screen.getByText("Documentos"));
	const row = screen.getByText("Modelo 2 Futsal").closest("button");
	const count = row?.querySelector("span:last-child")?.textContent ?? null;
	await userEvent.click(screen.getByText("Documentos")); // close menu again
	return count;
}

function levelGroup(label: string) {
	const group = screen.getByText(label).closest("div")?.parentElement;
	if (!group) {
		throw new Error(`Could not find the group for ${label}`);
	}
	return group;
}

function printedAthletes() {
	return mockPrintModelo2Bulk.mock.calls[0]![0] as { athleteName: string }[];
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("BulkModelo2Dialog", () => {
	beforeEach(() => {
		mockFetchAthleteById.mockImplementation((id: string) => {
			const map: Record<string, ReturnType<typeof makeDetail>> = {
				a1: makeDetail("a1", "Atleta Petiz"),
				a2: makeDetail("a2", "Atleta Benjamim"),
				a3: makeDetail("a3", "Atleta Iniciado"),
				a4: makeDetail("a4", "Atleta Sem Nível"),
			};
			return Promise.resolve(map[id]);
		});
	});

	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	// ── Rendering ──────────────────────────────────────────────────────────

	it("renders the dialog with title and subtitle", async () => {
		await openDialog();
		expect(screen.getByText("Modelo 2 — Atletas Futsal")).toBeInTheDocument();
		expect(screen.getByText(/Selecione os atletas e gere por escalão/)).toBeInTheDocument();
	});

	it("shows athlete names grouped under their level headers", async () => {
		await openDialog();
		expect(screen.getByText("Petizes (1)")).toBeInTheDocument();
		expect(screen.getByText("Benjamins (1)")).toBeInTheDocument();
		expect(screen.getAllByText("Atleta Petiz").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Atleta Benjamim").length).toBeGreaterThanOrEqual(1);
	});

	it("shows 'Sem escalão' for athletes with no futsalLevel", async () => {
		await openDialog([NO_LEVEL]);
		expect(screen.getByText("Sem escalão (1)")).toBeInTheDocument();
	});

	it("orders level groups Petizes before Benjamins before Iniciados", async () => {
		await openDialog([INICIADO, PETIZ, BENJAMIM]);
		const headers = screen
			.getAllByRole("checkbox")
			.map((cb) => cb.closest("label")?.textContent ?? "")
			.filter((t) => /\(\d+\)/.test(t));
		const petizIdx = headers.findIndex((t) => t.includes("Petizes"));
		const benjamimIdx = headers.findIndex((t) => t.includes("Benjamins"));
		const iniciadoIdx = headers.findIndex((t) => t.includes("Iniciados"));
		expect(petizIdx).toBeLessThan(benjamimIdx);
		expect(benjamimIdx).toBeLessThan(iniciadoIdx);
	});

	it("shows per-level Imprimir and ZIP buttons", async () => {
		await openDialog();
		// Each level group has its own Imprimir + ZIP buttons
		expect(
			within(levelGroup("Petizes (1)")).getByRole("button", { name: "Imprimir" }),
		).toBeInTheDocument();
		expect(
			within(levelGroup("Petizes (1)")).getByRole("button", { name: "ZIP" }),
		).toBeInTheDocument();
	});

	it("shows global 'Imprimir seleção' and 'ZIP seleção' buttons", async () => {
		await openDialog();
		expect(screen.getByRole("button", { name: "Imprimir seleção" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /ZIP seleção|PDF seleção/ })).toBeInTheDocument();
	});

	it("shows 'Selecionar todos (N)' with correct count", async () => {
		await openDialog([PETIZ, BENJAMIM, INICIADO]);
		expect(screen.getByText("Selecionar todos (3)")).toBeInTheDocument();
	});

	// ── Checkbox state ─────────────────────────────────────────────────────

	it("starts with all athletes selected", async () => {
		await openDialog();
		expectAthleteCheckboxesChecked(true);
	});

	it("deselects all when 'Selecionar todos' is unchecked", async () => {
		const user = userEvent.setup();
		await openDialog();
		await user.click(screen.getByRole("checkbox", { name: /Selecionar todos/ }));
		expectAthleteCheckboxesChecked(false);
	});

	it("re-selects all when 'Selecionar todos' is clicked again after deselecting", async () => {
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
		const athlete = findAthleteCheckbox("Atleta Petiz");
		expect(athlete).toBeChecked();
		await user.click(athlete!);
		expect(athlete).not.toBeChecked();
	});

	it("level checkbox toggles all athletes in that level", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		// Click the Petizes level checkbox to deselect
		const petizLevelCb = screen.getByRole("checkbox", { name: /Petizes \(1\)/ });
		await user.click(petizLevelCb);
		expect(findAthleteCheckbox("Atleta Petiz")).not.toBeChecked();
		// Benjamim should still be checked
		expect(findAthleteCheckbox("Atleta Benjamim")).toBeChecked();
	});

	it("level checkbox re-selects all in level when clicked again", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		const petizLevelCb = screen.getByRole("checkbox", { name: /Petizes \(1\)/ });
		await user.click(petizLevelCb); // deselect
		await user.click(petizLevelCb); // re-select
		expect(findAthleteCheckbox("Atleta Petiz")).toBeChecked();
	});

	// ── Global action buttons ──────────────────────────────────────────────

	async function openDialogWithNoneSelected() {
		const user = userEvent.setup();
		await openDialog();
		await user.click(screen.getByRole("checkbox", { name: /Selecionar todos/ }));
		return user;
	}

	it("global action buttons are disabled when nothing is selected", async () => {
		await openDialogWithNoneSelected();
		expect(screen.getByRole("button", { name: "Imprimir seleção" })).toBeDisabled();
		expect(screen.getByRole("button", { name: /ZIP seleção|PDF seleção/ })).toBeDisabled();
	});

	it("shows 'PDF seleção' when only one athlete is selected", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		await user.click(findAthleteCheckbox("Atleta Benjamim")!);
		expect(screen.getByRole("button", { name: "PDF seleção" })).toBeInTheDocument();
	});

	it("shows 'ZIP seleção' when multiple athletes are selected", async () => {
		await openDialog([PETIZ, BENJAMIM]);
		expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeInTheDocument();
	});

	// ── Print actions ──────────────────────────────────────────────────────

	async function printSingleAthlete() {
		const user = userEvent.setup();
		await openDialog([PETIZ]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(mockPrintModelo2Bulk).toHaveBeenCalledTimes(1));
		return user;
	}

	it("'Imprimir seleção' calls printModelo2Bulk with selected athletes and closes", async () => {
		await printSingleAthlete();
		expect(mockPrintModelo2Bulk).toHaveBeenCalledWith(
			expect.arrayContaining([expect.objectContaining({ athleteName: "Atleta Petiz" })]),
		);
		await waitFor(() =>
			expect(screen.queryByText("Modelo 2 — Atletas Futsal")).not.toBeInTheDocument(),
		);
	});

	it("per-level 'Imprimir' calls printModelo2Bulk with only that level's athletes", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		await user.click(within(levelGroup("Petizes (1)")).getByRole("button", { name: "Imprimir" }));
		await waitFor(() => expect(mockPrintModelo2Bulk).toHaveBeenCalledTimes(1));
		const athletes = printedAthletes();
		expect(athletes).toHaveLength(1);
		expect(athletes[0]?.athleteName).toBe("Atleta Petiz");
	});

	it("per-level 'Imprimir' ignores checkbox selection state", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		await user.click(findAthleteCheckbox("Atleta Petiz")!);
		await user.click(within(levelGroup("Petizes (1)")).getByRole("button", { name: "Imprimir" }));
		await waitFor(() => expect(mockPrintModelo2Bulk).toHaveBeenCalledTimes(1));
		expect(printedAthletes()[0]?.athleteName).toBe("Atleta Petiz");
	});

	// ── Download actions ───────────────────────────────────────────────────

	it("'ZIP seleção' calls downloadModelo2Zip with all selected athletes", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		await user.click(screen.getByRole("button", { name: "ZIP seleção" }));
		await waitFor(() => expect(mockDownloadModelo2Zip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadModelo2Zip.mock.calls[0] as [
			{ filename: string }[],
			string,
		];
		expect(entries).toHaveLength(2);
		expect(zipName).toBe("modelo2_futsal.zip");
	});

	it("per-level 'ZIP' calls downloadModelo2Zip with correct filename", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		await user.click(within(levelGroup("Benjamins (1)")).getByRole("button", { name: "ZIP" }));
		await waitFor(() => expect(mockDownloadModelo2Zip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadModelo2Zip.mock.calls[0] as [
			{ filename: string }[],
			string,
		];
		expect(entries).toHaveLength(1);
		expect(zipName).toBe("modelo2_benjamins.zip");
	});

	it("passes correct level to PDF data", async () => {
		await printSingleAthlete();
		const [dataList] = mockPrintModelo2Bulk.mock.calls[0] as [{ level: string }[]];
		expect(dataList[0]?.level).toBe("Petizes");
	});

	it("passes correct filenames to downloadModelo2Zip", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ]);
		await user.click(screen.getByRole("button", { name: "PDF seleção" }));
		await waitFor(() => expect(mockDownloadModelo2Zip).toHaveBeenCalledTimes(1));
		const [entries] = mockDownloadModelo2Zip.mock.calls[0] as [{ filename: string }[]];
		expect(entries[0]?.filename).toBe("modelo2_Atleta_Petiz.pdf");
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
		await openDialog([PETIZ]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		return { user, resolve: () => resolveDetail(makeDetail("a1", "Atleta Petiz")) };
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
		expect(screen.queryByText("Modelo 2 — Atletas Futsal")).not.toBeInTheDocument();
	});

	it("'Fechar' is disabled while loading", async () => {
		const { resolve } = await triggerLoadingState();
		await waitFor(() => expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled());
		resolve();
	});

	// ── Menu item visibility ────────────────────────────────────────────────

	it("does not show 'Modelo 2 Futsal' menu item when no Futsal athletes exist", async () => {
		const nonFutsal = makeListItem({
			id: "x1",
			name: "Xadrez Atleta",
			futsalLevel: null,
			activeSports: ["Xadrez"],
		});
		mockFetchAthletes.mockResolvedValue([nonFutsal]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Xadrez Atleta")).toBeInTheDocument();
		await userEvent.click(screen.getByText("Documentos"));
		expect(screen.queryByText(/Modelo 2 Futsal/)).not.toBeInTheDocument();
	});

	it("shows 'Modelo 2 Futsal' menu item with correct count", async () => {
		mockFetchAthletes.mockResolvedValue([PETIZ, BENJAMIM, INICIADO]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Documentos")).toBeInTheDocument();
		expect(await modelo2MenuCount()).toBe("(3)");
	});

	it("count updates when sport filter hides some Futsal athletes", async () => {
		const user = userEvent.setup();
		const voleibol = makeListItem({
			id: "v1",
			name: "Volei Atleta",
			futsalLevel: null,
			activeSports: ["Voleibol"],
		});
		mockFetchAthletes.mockResolvedValue([PETIZ, BENJAMIM, voleibol]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Documentos")).toBeInTheDocument();
		expect(await modelo2MenuCount()).toBe("(2)");
		// Filter by Voleibol — no Futsal athletes in filtered view
		const sportSelect = screen.getByRole("combobox", { name: "Modalidade" });
		await user.selectOptions(sportSelect, "Voleibol");
		await user.click(screen.getByText("Documentos"));
		expect(screen.queryByText(/Modelo 2 Futsal/)).not.toBeInTheDocument();
	});
});
