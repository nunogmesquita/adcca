import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoachesPage } from "./CoachesPage";

const mockNavigate = vi.fn();
vi.mock("react-router", () => ({ useNavigate: () => mockNavigate }));

const mockFetchCoaches = vi.fn();
const mockFetchCoachById = vi.fn();
const mockDownloadDocumentsZip = vi.fn().mockResolvedValue({ downloaded: 1, skipped: 0 });

vi.mock("@/utils/documentDownload", () => ({
	downloadDocumentsZip: (...args: unknown[]) => mockDownloadDocumentsZip(...args),
}));

vi.mock("@/api/admin", () => ({
	fetchCoaches: (...args: unknown[]) => mockFetchCoaches(...args),
	fetchCoachById: (...args: unknown[]) => mockFetchCoachById(...args),
	createCoach: vi.fn(),
}));

vi.mock("@/api/coaches", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

const COACH_A = {
	id: "c1",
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
					],
				},
				c2: { ...COACH_B, photoUrl: null, documents: [] },
			};
			return Promise.resolve(map[id]);
		});
	});

	it("shows the Documentos dropdown with Fotos and Cartão de Cidadão", async () => {
		render(<CoachesPage />);
		await waitFor(() => expect(screen.getByText("Documentos")).toBeInTheDocument());
		await userEvent.click(screen.getByText("Documentos"));
		expect(screen.getByText("Fotos")).toBeInTheDocument();
		expect(screen.getByText("Cartão de Cidadão")).toBeInTheDocument();
	});

	it("shows coaches sorted alphabetically in the Fotos dialog", async () => {
		render(<CoachesPage />);
		await waitFor(() => expect(screen.getByText("Documentos")).toBeInTheDocument());
		await userEvent.click(screen.getByText("Documentos"));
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
		render(<CoachesPage />);
		await waitFor(() => expect(screen.getByText("Documentos")).toBeInTheDocument());
		await userEvent.click(screen.getByText("Documentos"));
		await userEvent.click(screen.getByText("Fotos"));
		await waitFor(() => expect(screen.getByText("sem documento")).toBeInTheDocument());
	});

	it("downloads the CC selection as a ZIP with the correct filename", async () => {
		render(<CoachesPage />);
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
		expect(zipName).toBe("cc_equipa_tecnica.zip");
		expect(entries.map((e) => e.filename)).toContain("cc_Bruno.jpg");
	});
});
