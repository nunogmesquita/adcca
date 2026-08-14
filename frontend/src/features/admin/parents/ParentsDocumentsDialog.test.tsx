import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ParentsPage } from "./ParentsPage";

const mockNavigate = vi.fn();
vi.mock("react-router", () => ({ useNavigate: () => mockNavigate }));

const mockFetchParents = vi.fn();
const mockFetchParentById = vi.fn();
const mockDownloadDocumentsZip = vi.fn().mockResolvedValue({ downloaded: 1, skipped: 0 });

vi.mock("@/utils/documentDownload", () => ({
	downloadDocumentsZip: (...args: unknown[]) => mockDownloadDocumentsZip(...args),
}));

vi.mock("@/api/admin", () => ({
	fetchParents: (...args: unknown[]) => mockFetchParents(...args),
	fetchParentById: (...args: unknown[]) => mockFetchParentById(...args),
	createParent: vi.fn(),
}));

vi.mock("@/api/parents", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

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

	it("shows the Documentos dropdown with only Cartão de Cidadão", async () => {
		render(<ParentsPage />);
		await waitFor(() => expect(screen.getByText("Documentos")).toBeInTheDocument());
		await userEvent.click(screen.getByText("Documentos"));
		expect(screen.getByText("Cartão de Cidadão")).toBeInTheDocument();
		expect(screen.queryByText("Fotos")).not.toBeInTheDocument();
	});

	it("shows parents sorted alphabetically in the CC dialog", async () => {
		render(<ParentsPage />);
		await waitFor(() => expect(screen.getByText("Documentos")).toBeInTheDocument());
		await userEvent.click(screen.getByText("Documentos"));
		await userEvent.click(screen.getByText("Cartão de Cidadão"));
		await waitFor(() => expect(screen.getAllByText(/EE$/).length).toBeGreaterThan(0));
		const checkboxLabels = screen
			.getAllByRole("checkbox")
			.map((cb) => cb.closest("label")?.textContent)
			.filter((text): text is string => !!text && /EE/.test(text));
		expect(checkboxLabels[0]).toContain("Ana EE");
		expect(checkboxLabels[1]).toContain("Bruno EE");
	});

	it("marks parents without a CC as 'sem documento'", async () => {
		render(<ParentsPage />);
		await waitFor(() => expect(screen.getByText("Documentos")).toBeInTheDocument());
		await userEvent.click(screen.getByText("Documentos"));
		await userEvent.click(screen.getByText("Cartão de Cidadão"));
		await waitFor(() => expect(screen.getByText("sem documento")).toBeInTheDocument());
	});

	it("downloads the CC selection as a ZIP with the correct filename", async () => {
		render(<ParentsPage />);
		await waitFor(() => expect(screen.getByText("Documentos")).toBeInTheDocument());
		await userEvent.click(screen.getByText("Documentos"));
		await userEvent.click(screen.getByText("Cartão de Cidadão"));
		await waitFor(() => expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeEnabled());
		await userEvent.click(screen.getByRole("button", { name: "ZIP seleção" }));
		await waitFor(() => expect(mockDownloadDocumentsZip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadDocumentsZip.mock.calls[0] as [
			{ filename: string }[],
			string,
		];
		expect(zipName).toBe("cc_encarregados_educacao.zip");
		expect(entries.map((e) => e.filename)).toContain("cc_Bruno_EE.jpg");
	});
});
