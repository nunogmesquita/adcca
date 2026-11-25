import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	expectZipDownload,
	mockDownloadDocumentsZip,
	mockNavigate,
} from "../shared/documentsDialog.test-utils";
import { CoachesPage } from "./CoachesPage";

vi.mock("react-router", async (importOriginal) => ({
	...(await importOriginal<typeof import("react-router")>()),
	useNavigate: () => mockNavigate,
}));

const mockFetchCoaches = vi.fn();
const mockFetchCoachById = vi.fn();

vi.mock("@/utils/documentDownload", () => ({
	downloadDocumentsZip: (...args: unknown[]) => mockDownloadDocumentsZip(...args),
}));

vi.mock("@/api/admin", () => ({
	deleteCoach: vi.fn(),
	fetchCoaches: (...args: unknown[]) => mockFetchCoaches(...args),
	fetchCoachById: (...args: unknown[]) => mockFetchCoachById(...args),
	createCoach: vi.fn(),
}));

vi.mock("@/api/coaches", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

const COACH_A = {
	id: "c1",
	kind: "COACH",
	name: "Bruno",
	birthDate: null,
	sports: ["Futsal"],
	phone: null,
	email: null,
	nif: null,
	cc: null,
};
const COACH_B = {
	id: "c2",
	kind: "COACH",
	name: "Ana",
	birthDate: null,
	sports: ["Voleibol"],
	phone: null,
	email: null,
	nif: null,
	cc: null,
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("CoachesPage — Fotos / CC bulk download", () => {
	beforeEach(() => {
		mockFetchCoaches.mockResolvedValue([COACH_A, COACH_B]);
		mockFetchCoachById.mockImplementation((id: string) => {
			const map: Record<string, unknown> = {
				c1: {
					...COACH_A,
					photoUrl: "https://s3/c1-photo.jpg",
					documents: [
						{
							id: "c1-cc",
							docType: "CITIZEN_CARD",
							fileName: "cc.jpg",
							contentType: "image/jpeg",
							downloadUrl: "https://s3/c1-cc.jpg",
							uploadedAt: null,
						},
						{
							id: "c1-tptd",
							docType: "TPTD_CERTIFICATE",
							fileName: "tptd.pdf",
							contentType: "application/pdf",
							downloadUrl: "https://s3/c1-tptd.pdf",
							uploadedAt: null,
						},
					],
				},
				c2: { ...COACH_B, photoUrl: null, documents: [] },
			};
			return Promise.resolve(map[id]);
		});
	});

	it("shows the Documentos dropdown with Fotos and Cartão de Cidadão", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		expect(screen.getByText("Fotos")).toBeInTheDocument();
		expect(screen.getByText("Cartão de Cidadão")).toBeInTheDocument();
	});

	it("shows coaches sorted alphabetically in the Fotos dialog", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Fotos"));
		await waitFor(() => expect(screen.getAllByText("Bruno").length).toBeGreaterThan(0));
		const checkboxLabels = screen
			.getAllByRole("checkbox")
			.map((cb) => cb.closest("label")?.textContent)
			.filter((text): text is string => !!text && /^(Ana|Bruno)/.test(text));
		expect(checkboxLabels[0]).toContain("Ana");
		expect(checkboxLabels[1]).toContain("Bruno");
	});

	it("marks coaches without a photo as 'sem documento'", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Fotos"));
		expect(await screen.findByText("sem documento")).toBeInTheDocument();
	});

	it("downloads the CC selection as a ZIP with the correct filename", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Cartão de Cidadão"));
		await expectZipDownload("cc_equipa_tecnica.zip", ["cc_Bruno.jpg"]);
	});

	it("offers the criminal record, TPTD and UEFA documents too", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		expect(screen.getByText("Registo criminal")).toBeInTheDocument();
		expect(screen.getByText("Cédula de treinador (TPTD)")).toBeInTheDocument();
		expect(screen.getByText("Licença UEFA")).toBeInTheDocument();
	});

	it("lists only coaches with licences for the licence documents", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		// TPTD counts the futsal coach only; the criminal record counts both.
		expect(screen.getByText("Cédula de treinador (TPTD)").parentElement).toHaveTextContent("(1)");
		expect(screen.getByText("Registo criminal").parentElement).toHaveTextContent("(2)");
	});

	it("counts only Gestores de Segurança for the security documents", async () => {
		mockFetchCoaches.mockResolvedValue([COACH_A, { ...COACH_B, securityManager: true }]);
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		expect(screen.getByText("Diploma SBV").parentElement).toHaveTextContent("(1)");
		expect(screen.getByText("Curso de Gestor de Segurança").parentElement).toHaveTextContent("(1)");
		expect(screen.getByText("Declaração de Vínculo").parentElement).toHaveTextContent("(1)");
	});

	it("does not count staff with Futsal for the licence documents", async () => {
		mockFetchCoaches.mockResolvedValue([
			COACH_A,
			{ ...COACH_B, kind: "STAFF", sports: ["Futsal"] },
		]);
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		expect(screen.getByText("Cédula de treinador (TPTD)").parentElement).toHaveTextContent("(1)");
	});

	it("downloads the TPTD documents as a ZIP", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Cédula de treinador (TPTD)"));
		// Only one coach has licences, so the dialog offers a single download.
		await waitFor(() => expect(screen.getByRole("button", { name: "Descarregar" })).toBeEnabled());
		await userEvent.click(screen.getByRole("button", { name: "Descarregar" }));
		await waitFor(() => expect(mockDownloadDocumentsZip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadDocumentsZip.mock.calls[0] as [
			{ filename: string }[],
			string,
		];
		expect(zipName).toBe("tptd_equipa_tecnica.zip");
		expect(entries.map((e) => e.filename)).toEqual(["tptd_Bruno.pdf"]);
	});

	it("marks coaches without the criminal record as 'sem documento'", async () => {
		render(<CoachesPage />, { wrapper: MemoryRouter });
		await userEvent.click(await screen.findByText("Documentos"));
		await userEvent.click(screen.getByText("Registo criminal"));
		await waitFor(() => expect(screen.getAllByText("sem documento")).toHaveLength(2));
	});
});
