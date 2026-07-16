import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AthleteDetailPage } from "./AthleteDetailPage";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", () => ({
	useParams: () => ({ id: "ath-1" }),
	useNavigate: () => mockNavigate,
}));

const mockUpdateAthlete = vi.fn();

vi.mock("../../api/admin", () => ({
	fetchAthleteById: vi.fn().mockResolvedValue({
		id: "ath-1",
		name: "Diogo Mendes",
		birthDate: "2012-06-14",
		gender: "M",
		schoolYear: "ANO_9",
		phone: "916333444",
		nif: "999888773",
		cc: "12345678ZZ30",
		ccValidity: "2030-12-31",
		niss: "99887766543",
		healthNumber: "987654321",
		address: "Av. da Liberdade, 100",
		zipCode: "4700-001",
		city: "Guimarães",
		height: 172,
		weight: 62,
		isCaldinhasStudent: false,
		parent: {
			id: "par-1",
			name: "Sofia Mendes",
			email: "sofia@email.com",
			phone: "956789012",
			nif: "567890120",
			cc: null,
			relation: "TUTOR",
			whatsAppConsent: false,
		},
		enrollmentHistory: [
			{
				submissionId: "sub-1",
				season: "2026/2027",
				selections: [
					{
						enrollmentId: "enr-1",
						sport: "Xadrez",
						sportKey: "XADREZ",
						levelGroup: "COMPETICÃO",
						assignedActivityCode: "XAD2",
						status: "ACTIVE",
					},
					{
						enrollmentId: "enr-2",
						sport: "Voleibol",
						sportKey: "VOLEIBOL",
						levelGroup: "INICIADAS",
						assignedActivityCode: null,
						status: "CANCELLED",
					},
				],
				hasSibling: false,
				isCoachChild: false,
				createdAt: "2026-07-03T11:00:00Z",
			},
		],
		siblings: [
			{
				id: "ath-sibling-1",
				name: "Maria Mendes",
				birthDate: "2015-02-10",
				gender: "F",
				schoolYear: "ANO_6",
			},
		],
		documents: [],
		createdAt: "2026-06-01T10:00:00Z",
	}),
	updateAthlete: (...args: unknown[]) => mockUpdateAthlete(...args),
}));

describe("AthleteDetailPage", () => {
	afterEach(() => cleanup());

	beforeEach(() => {
		mockNavigate.mockClear();
		mockUpdateAthlete.mockClear();
		mockUpdateAthlete.mockResolvedValue({
			id: "ath-1",
			name: "Diogo Mendes",
			birthDate: "2012-06-14",
			gender: "M",
			schoolYear: "ANO_9",
			phone: "916333444",
			nif: "999888773",
			cc: "12345678ZZ30",
			ccValidity: "2030-12-31",
			niss: "99887766543",
			healthNumber: "987654321",
			address: "Av. da Liberdade, 100",
			zipCode: "4700-001",
			city: "Guimarães",
			height: 172,
			weight: 62,
			isCaldinhasStudent: false,
			parent: {
				id: "par-1",
				name: "Sofia Mendes",
				email: "sofia@email.com",
				phone: "956789012",
				nif: "567890120",
				cc: null,
				relation: "TUTOR",
				whatsAppConsent: false,
			},
			enrollmentHistory: [],
			siblings: [],
			documents: [],
			createdAt: "2026-06-01T10:00:00Z",
		});
	});

	it("should render athlete personal details", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Diogo Mendes").length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText("12345678ZZ30").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Av. da Liberdade, 100").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Guimarães").length).toBeGreaterThanOrEqual(1);
	});

	it("should render parent information", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Sofia Mendes").length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText("sofia@email.com").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Tutor").length).toBeGreaterThanOrEqual(1);
	});

	it("should render enrollment history", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText(/Época 2026\/2027/).length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText(/Xadrez — COMPETICAO/).length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText(/Voleibol — INICIADAS/).length).toBeGreaterThanOrEqual(1);
	});

	it("should show documents placeholder", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText(/documentos em desenvolvimento/).length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should show photo placeholder", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText(/Foto/).length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should render siblings section with sibling names", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Maria Mendes").length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should enter edit mode and show save/cancel", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getByText("Editar"));

		expect(screen.getAllByText("Guardar").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Cancelar").length).toBeGreaterThanOrEqual(1);
	});

	it("should cancel edit mode", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getByText("Editar"));
		await user.click(screen.getByText("Cancelar"));

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should call updateAthlete on save", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getByText("Editar"));
		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockUpdateAthlete).toHaveBeenCalledWith(
				"ath-1",
				expect.objectContaining({
					name: "Diogo Mendes",
					gender: "M",
				}),
			);
		});
	});

	it("should navigate back when clicking back link", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("← Voltar aos atletas").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getByText("← Voltar aos atletas"));
		expect(mockNavigate).toHaveBeenCalledWith("/admin/athletes");
	});
});
