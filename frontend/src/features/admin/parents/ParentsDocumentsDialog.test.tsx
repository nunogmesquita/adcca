import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	expectZipDownload,
	mockDownloadDocumentsZip,
	mockNavigate,
} from "../shared/documentsDialog.test-utils";
import { ParentsPage } from "./ParentsPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachFamily", async (original) => ({
	...(await original<typeof import("@/api/coachFamily")>()),
	fetchGuardianCoaches: vi.fn().mockRejectedValue(new Error("not under test")),
}));

vi.mock("react-router", async (importOriginal) => ({
	...(await importOriginal<typeof import("react-router")>()),
	useNavigate: () => mockNavigate,
	useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));

const mockFetchParents = vi.fn();
const mockFetchParentById = vi.fn();

vi.mock("@/utils/documentDownload", () => ({
	downloadDocumentsZip: (...args: unknown[]) => mockDownloadDocumentsZip(...args),
}));

vi.mock("@/api/admin", () => ({
	deleteParent: vi.fn(),
	fetchParents: (...args: unknown[]) => mockFetchParents(...args),
	fetchParentById: (...args: unknown[]) => mockFetchParentById(...args),
	createParent: vi.fn(),
}));

vi.mock("@/api/parents", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s-1", name: "2026/2027", active: true }]),
}));

const PARENT_A = {
	id: "p1",
	name: "Bruno EE",
	email: "bruno@example.com",
	phone: null,
	nif: null,
	relation: "PAI",
	whatsAppConsent: false,
	athleteCount: 1,
	athleteNames: ["Filho A"],
	totalMonthlyFee: null,
};
const PARENT_B = {
	id: "p2",
	name: "Ana EE",
	email: "ana@example.com",
	phone: null,
	nif: null,
	relation: "MAE",
	whatsAppConsent: false,
	athleteCount: 1,
	athleteNames: ["Filho B"],
	totalMonthlyFee: null,
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("ParentsPage — CC bulk download", () => {
	beforeEach(() => {
		mockFetchParents.mockResolvedValue([PARENT_A, PARENT_B]);
		mockFetchParentById.mockImplementation((id: string) => {
			const map: Record<string, unknown> = {
				p1: {
					...PARENT_A,
					cc: "111",
					ccValidity: null,
					documents: [
						{
							id: "p1-cc",
							docType: "CITIZEN_CARD",
							fileName: "cc.jpg",
							contentType: "image/jpeg",
							downloadUrl: "https://s3/p1-cc.jpg",
							uploadedAt: null,
						},
					],
				},
				p2: { ...PARENT_B, cc: null, ccValidity: null, documents: [] },
			};
			return Promise.resolve(map[id]);
		});
	});

	it("shows the Documentos dropdown with only Documento de identificação", async () => {
		render(<ParentsPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		expect(screen.getByText("Documento de identificação")).toBeInTheDocument();
		expect(screen.queryByText("Fotos")).not.toBeInTheDocument();
	});

	it("shows parents sorted alphabetically in the CC dialog", async () => {
		render(<ParentsPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Documento de identificação"));
		await waitFor(() => expect(screen.getAllByText(/EE$/).length).toBeGreaterThan(0));
		const checkboxLabels = screen
			.getAllByRole("checkbox")
			.map((cb) => cb.closest("label")?.textContent)
			.filter((text): text is string => !!text && /EE/.test(text));
		expect(checkboxLabels[0]).toContain("Ana EE");
		expect(checkboxLabels[1]).toContain("Bruno EE");
	});

	it("marks parents without a CC as 'sem documento'", async () => {
		render(<ParentsPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Documento de identificação"));
		expect(await screen.findByText("sem documento")).toBeInTheDocument();
	});

	it("downloads the CC selection as a ZIP with the correct filename", async () => {
		render(<ParentsPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Documento de identificação"));
		await expectZipDownload("cc_encarregados_educacao.zip", ["cc_Bruno_EE.jpg"]);
	});
});
