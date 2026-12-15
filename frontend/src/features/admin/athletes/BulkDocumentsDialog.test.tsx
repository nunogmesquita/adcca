import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AthletesPage } from "./AthletesPage";
import {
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

const mockDownloadDocumentsZip = vi.fn().mockResolvedValue({ downloaded: 2, skipped: 0 });
vi.mock("@/utils/documentDownload", () => ({
	downloadDocumentsZip: (...args: unknown[]) => mockDownloadDocumentsZip(...args),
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

const FUTSAL_A = makeListItem({ id: "a1", name: "Atleta Futsal A", activeSports: ["Futsal"] });
const ANDEBOL_B = makeListItem({ id: "a2", name: "Atleta Andebol B", activeSports: ["Andebol"] });

function detailWithDocs(
	id: string,
	name: string,
	opts: { photoUrl?: string | null; ccUrl?: string | null } = {},
) {
	const base = makeDetail(id, name);
	const documents = [];
	if (opts.ccUrl) {
		documents.push({
			id: `${id}-cc`,
			docType: "CITIZEN_CARD",
			label: "CC",
			fileName: "cc.jpg",
			contentType: "image/jpeg",
			downloadUrl: opts.ccUrl,
			uploadedAt: "2024-01-01T00:00:00",
		});
	}
	return { ...base, photoUrl: opts.photoUrl ?? null, documents };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("AthletesPage — Fotos / CC bulk download", () => {
	beforeEach(() => {
		mockFetchAthleteById.mockImplementation((id: string) => {
			const map: Record<string, unknown> = {
				a1: detailWithDocs("a1", "Atleta Futsal A", {
					photoUrl: "https://s3/a1-photo.jpg",
					ccUrl: "https://s3/a1-cc.jpg",
				}),
				a2: detailWithDocs("a2", "Atleta Andebol B", { photoUrl: null, ccUrl: null }),
			};
			return Promise.resolve(map[id]);
		});
	});

	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("shows Fotos and Documento de identificação menu items with total count", async () => {
		mockFetchAthletes.mockResolvedValue([FUTSAL_A, ANDEBOL_B]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		expect(screen.getByText("Fotos")).toBeInTheDocument();
		expect(screen.getByText("Documento de identificação")).toBeInTheDocument();
	});

	it("opens the Fotos dialog grouped by sport", async () => {
		mockFetchAthletes.mockResolvedValue([FUTSAL_A, ANDEBOL_B]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Documentos")).toBeInTheDocument();
		await openDocumentsMenuItem("Fotos");
		expect(await screen.findByText("Andebol (1)")).toBeInTheDocument();
		expect(screen.getByText("Futsal (1)")).toBeInTheDocument();
	});

	it("marks athletes without a photo as 'sem documento' in the Fotos dialog", async () => {
		mockFetchAthletes.mockResolvedValue([FUTSAL_A, ANDEBOL_B]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Documentos")).toBeInTheDocument();
		await openDocumentsMenuItem("Fotos");
		expect(await screen.findByText("sem documento")).toBeInTheDocument();
	});

	it("downloads the CC selection as a ZIP", async () => {
		mockFetchAthletes.mockResolvedValue([FUTSAL_A]);
		render(<AthletesPage />, { wrapper: MemoryRouter });
		await screen.findByText("Documentos");
		await openDocumentsMenuItem("Documento de identificação");
		await waitFor(() => expect(screen.getByRole("button", { name: "Descarregar" })).toBeEnabled());
		await userEvent.click(screen.getByRole("button", { name: "Descarregar" }));
		await waitFor(() => expect(mockDownloadDocumentsZip).toHaveBeenCalledTimes(1));
		const [entries] = mockDownloadDocumentsZip.mock.calls[0] as [{ filename: string }[]];
		expect(entries[0]?.filename).toBe("cc_Atleta_Futsal_A.jpg");
	});
});
