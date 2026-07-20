import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAthletes } from "./AdminAthletes";

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockNavigate = vi.fn();
vi.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }));

const mockPrintModelo2Bulk = vi.fn().mockResolvedValue(undefined);
const mockDownloadModelo2Zip = vi.fn().mockResolvedValue(undefined);
vi.mock("../../utils/fillModelo2", () => ({
	printModelo2Bulk: (...args: unknown[]) => mockPrintModelo2Bulk(...args),
	downloadModelo2Zip: (...args: unknown[]) => mockDownloadModelo2Zip(...args),
}));

vi.mock("../../utils/fillExameMedico", () => ({
	printExameMedicoBulk: vi.fn().mockResolvedValue(undefined),
	downloadExameMedicoZip: vi.fn().mockResolvedValue(undefined),
	isEligibleForExameMedico: () => true,
}));

const mockFetchAthleteById = vi.fn();
const mockFetchAthletes = vi.fn();
vi.mock("../../api/admin", () => ({
	fetchAthletes: (...args: unknown[]) => mockFetchAthletes(...args),
	fetchAthleteById: (...args: unknown[]) => mockFetchAthleteById(...args),
	createAthlete: vi.fn(),
}));

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeListItem(overrides: {
	id: string;
	name: string;
	futsalLevel: string | null;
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
		activeSports: ["FUTSAL"],
		futsalLevel: null,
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

const PETIZ = makeListItem({ id: "a1", name: "Atleta Petiz", futsalLevel: "PETIZES" });
const BENJAMIM = makeListItem({ id: "a2", name: "Atleta Benjamim", futsalLevel: "BENJAMINS" });
const INICIADO = makeListItem({ id: "a3", name: "Atleta Iniciado", futsalLevel: "INICIADOS" });
const NO_LEVEL = makeListItem({ id: "a4", name: "Atleta Sem Nível", futsalLevel: null });

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function openDialog(athletes = [PETIZ, BENJAMIM]) {
	mockFetchAthletes.mockResolvedValue(athletes);
	render(<AdminAthletes />);
	await waitFor(() => expect(screen.getByText(/Modelo 2 Futsal/)).toBeInTheDocument());
	await userEvent.click(screen.getByText(/Modelo 2 Futsal/));
	await waitFor(() => expect(screen.getByText("Modelo 2 — Atletas Futsal")).toBeInTheDocument());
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
		const petizGroup = screen.getByText("Petizes (1)").closest("div")?.parentElement;
		expect(within(petizGroup!).getByRole("button", { name: "Imprimir" })).toBeInTheDocument();
		expect(within(petizGroup!).getByRole("button", { name: "ZIP" })).toBeInTheDocument();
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
		const dialog = screen.getByText("Modelo 2 — Atletas Futsal").closest(".fixed") as HTMLElement;
		const athleteCheckboxes = within(dialog)
			.getAllByRole("checkbox")
			.filter((cb) => cb.closest("label")?.textContent?.match(/^Atleta /));
		expect(athleteCheckboxes.length).toBeGreaterThan(0);
		for (const cb of athleteCheckboxes) {
			expect(cb).toBeChecked();
		}
	});

	it("deselects all when 'Selecionar todos' is unchecked", async () => {
		const user = userEvent.setup();
		await openDialog();
		const selectAll = screen.getByRole("checkbox", { name: /Selecionar todos/ });
		await user.click(selectAll);
		// All individual athlete checkboxes should be unchecked
		const athleteCheckboxes = screen
			.getAllByRole("checkbox")
			.filter((cb) => cb.closest("label")?.textContent?.match(/^Atleta /));
		for (const cb of athleteCheckboxes) {
			expect(cb).not.toBeChecked();
		}
	});

	it("re-selects all when 'Selecionar todos' is clicked again after deselecting", async () => {
		const user = userEvent.setup();
		await openDialog();
		const selectAll = screen.getByRole("checkbox", { name: /Selecionar todos/ });
		await user.click(selectAll); // deselect all
		await user.click(selectAll); // re-select all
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
		const petizCb = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta Petiz");
		expect(petizCb).toBeChecked();
		await user.click(petizCb!);
		expect(petizCb).not.toBeChecked();
	});

	it("level checkbox toggles all athletes in that level", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		// Click the Petizes level checkbox to deselect
		const petizLevelCb = screen.getByRole("checkbox", { name: /Petizes \(1\)/ });
		await user.click(petizLevelCb);
		const petizAthleteCb = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta Petiz");
		expect(petizAthleteCb).not.toBeChecked();
		// Benjamim should still be checked
		const benjamimAthleteCb = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta Benjamim");
		expect(benjamimAthleteCb).toBeChecked();
	});

	it("level checkbox re-selects all in level when clicked again", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		const petizLevelCb = screen.getByRole("checkbox", { name: /Petizes \(1\)/ });
		await user.click(petizLevelCb); // deselect
		await user.click(petizLevelCb); // re-select
		const petizAthleteCb = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta Petiz");
		expect(petizAthleteCb).toBeChecked();
	});

	// ── Global action buttons ──────────────────────────────────────────────

	it("global action buttons are disabled when nothing is selected", async () => {
		const user = userEvent.setup();
		await openDialog();
		const selectAll = screen.getByRole("checkbox", { name: /Selecionar todos/ });
		await user.click(selectAll); // deselect all
		expect(screen.getByRole("button", { name: "Imprimir seleção" })).toBeDisabled();
		expect(screen.getByRole("button", { name: /ZIP seleção|PDF seleção/ })).toBeDisabled();
	});

	it("shows 'PDF seleção' when only one athlete is selected", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		// Deselect one
		const benjamimCb = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta Benjamim");
		await user.click(benjamimCb!);
		expect(screen.getByRole("button", { name: "PDF seleção" })).toBeInTheDocument();
	});

	it("shows 'ZIP seleção' when multiple athletes are selected", async () => {
		await openDialog([PETIZ, BENJAMIM]);
		expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeInTheDocument();
	});

	// ── Print actions ──────────────────────────────────────────────────────

	it("'Imprimir seleção' calls printModelo2Bulk with selected athletes and closes", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(mockPrintModelo2Bulk).toHaveBeenCalledTimes(1));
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
		const petizGroup = screen.getByText("Petizes (1)").closest("div")?.parentElement;
		await user.click(within(petizGroup!).getByRole("button", { name: "Imprimir" }));
		await waitFor(() => expect(mockPrintModelo2Bulk).toHaveBeenCalledTimes(1));
		const [dataList] = mockPrintModelo2Bulk.mock.calls[0] as [{ athleteName: string }[]];
		expect(dataList).toHaveLength(1);
		expect(dataList[0]?.athleteName).toBe("Atleta Petiz");
	});

	it("per-level 'Imprimir' ignores checkbox selection state", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ, BENJAMIM]);
		// Deselect Petiz
		const petizCb = screen
			.getAllByRole("checkbox")
			.find((cb) => cb.closest("label")?.textContent === "Atleta Petiz");
		await user.click(petizCb!);
		// Click per-level Imprimir for Petizes — should still print Petiz
		const petizGroup = screen.getByText("Petizes (1)").closest("div")?.parentElement;
		await user.click(within(petizGroup!).getByRole("button", { name: "Imprimir" }));
		await waitFor(() => expect(mockPrintModelo2Bulk).toHaveBeenCalledTimes(1));
		const [dataList] = mockPrintModelo2Bulk.mock.calls[0] as [{ athleteName: string }[]];
		expect(dataList[0]?.athleteName).toBe("Atleta Petiz");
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
		const benjamimGroup = screen.getByText("Benjamins (1)").closest("div")?.parentElement;
		await user.click(within(benjamimGroup!).getByRole("button", { name: "ZIP" }));
		await waitFor(() => expect(mockDownloadModelo2Zip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadModelo2Zip.mock.calls[0] as [
			{ filename: string }[],
			string,
		];
		expect(entries).toHaveLength(1);
		expect(zipName).toBe("modelo2_benjamins.zip");
	});

	it("passes correct level to PDF data", async () => {
		const user = userEvent.setup();
		await openDialog([PETIZ]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(mockPrintModelo2Bulk).toHaveBeenCalledTimes(1));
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

	it("shows progress indicator while processing", async () => {
		let resolveDetail!: (v: unknown) => void;
		mockFetchAthleteById.mockReturnValue(
			new Promise((res) => {
				resolveDetail = res;
			}),
		);
		const user = userEvent.setup();
		await openDialog([PETIZ]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(screen.getByText(/A processar/)).toBeInTheDocument());
		resolveDetail(makeDetail("a1", "Atleta Petiz"));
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
		let resolveDetail!: (v: unknown) => void;
		mockFetchAthleteById.mockReturnValue(
			new Promise((res) => {
				resolveDetail = res;
			}),
		);
		const user = userEvent.setup();
		await openDialog([PETIZ]);
		await user.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() => expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled());
		resolveDetail(makeDetail("a1", "Atleta Petiz"));
	});

	// ── Button visibility ──────────────────────────────────────────────────

	it("does not show 'Modelo 2 Futsal' button when no Futsal athletes exist", async () => {
		const nonFutsal = makeListItem({
			id: "x1",
			name: "Xadrez Atleta",
			futsalLevel: null,
			activeSports: ["Xadrez"],
		});
		mockFetchAthletes.mockResolvedValue([nonFutsal]);
		render(<AdminAthletes />);
		await waitFor(() => expect(screen.getByText("Xadrez Atleta")).toBeInTheDocument());
		expect(screen.queryByText(/Modelo 2 Futsal/)).not.toBeInTheDocument();
	});

	it("shows 'Modelo 2 Futsal (N)' button with correct count", async () => {
		mockFetchAthletes.mockResolvedValue([PETIZ, BENJAMIM, INICIADO]);
		render(<AdminAthletes />);
		await waitFor(() => expect(screen.getByText("Modelo 2 Futsal (3)")).toBeInTheDocument());
	});

	it("count updates when sport filter hides some Futsal athletes", async () => {
		const user = userEvent.setup();
		const voleibol = makeListItem({
			id: "v1",
			name: "Volei Atleta",
			futsalLevel: null,
			activeSports: ["VOLEIBOL"],
		});
		mockFetchAthletes.mockResolvedValue([PETIZ, BENJAMIM, voleibol]);
		render(<AdminAthletes />);
		await waitFor(() => expect(screen.getByText("Modelo 2 Futsal (2)")).toBeInTheDocument());
		// Filter by Voleibol — no Futsal athletes in filtered view
		const sportSelect = screen.getByRole("combobox", { name: "Modalidade" });
		await user.selectOptions(sportSelect, "VOLEIBOL");
		await waitFor(() => expect(screen.queryByText(/Modelo 2 Futsal/)).not.toBeInTheDocument());
	});
});
