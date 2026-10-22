import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCoachById } from "@/api/admin";
import { CoachDetailPage } from "./CoachDetailPage";

const mockNavigate = vi.fn();

vi.mock("react-router", () => ({
	useParams: () => ({ id: "cc000001-0000-0000-0000-000000000005" }),
	useNavigate: () => mockNavigate,
	Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
		<a href={to}>{children}</a>
	),
}));

vi.mock("@/components/DocumentUpload", () => ({
	DocumentUpload: ({
		label,
		onUploadComplete,
	}: {
		label: string;
		onUploadComplete: () => void;
	}) => (
		<div>
			<span>{label}</span>
			<button type="button" onClick={onUploadComplete}>
				{`carregar ${label}`}
			</button>
		</div>
	),
}));

vi.mock("@/api/equipment", () => ({
	fetchAllEquipmentOrders: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/api/coachPayments", () => ({
	fetchCoachPayments: vi.fn().mockResolvedValue([]),
	createCoachPayment: vi.fn(),
	updateCoachPayment: vi.fn(),
	deleteCoachPayment: vi.fn(),
}));

const mockUpdateCoach = vi.fn();
const mockDeleteCoach = vi.fn();

vi.mock("@/api/admin", () => ({
	fetchCoachById: vi.fn().mockResolvedValue({
		id: "cc000001-0000-0000-0000-000000000005",
		name: "Tiago Ferreira",
		givenName: "Tiago",
		familyName: "Ferreira",
		birthDate: "1985-07-19",
		sports: ["Futsal", "Voleibol"],
		phone: "912100005",
		email: "tiago.ferreira@adcca.pt",
		nif: "999888773",
		cc: "11100005ZZ20",
	}),
	fetchSports: vi.fn().mockResolvedValue(["Futsal", "Voleibol", "Xadrez", "Dança"]),
	fetchCoaches: vi.fn().mockResolvedValue([
		{
			id: "cc000001-0000-0000-0000-000000000001",
			name: "Ricardo Pinto",
			sports: ["Futsal"],
			birthDate: null,
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000002",
			name: "Filipa Sousa",
			sports: ["Voleibol"],
			birthDate: null,
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000003",
			name: "Bruno Carvalho",
			sports: ["Xadrez"],
			birthDate: null,
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
	]),
	updateCoach: (...args: unknown[]) => mockUpdateCoach(...args),
	deleteCoach: (...args: unknown[]) => mockDeleteCoach(...args),
}));

describe("CoachDetailPage", () => {
	afterEach(() => {
		cleanup();
	});

	beforeEach(() => {
		mockNavigate.mockClear();
		mockUpdateCoach.mockClear();
		mockDeleteCoach.mockClear();
		mockUpdateCoach.mockResolvedValue({
			id: "cc000001-0000-0000-0000-000000000005",
			name: "Tiago Ferreira",
			birthDate: "1985-07-19",
			sports: ["Futsal", "Voleibol"],
			phone: "912100005",
			email: "tiago.ferreira@adcca.pt",
			nif: "999888773",
			cc: "11100005ZZ20",
		});
	});

	it("should render coach personal details", async () => {
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Tiago Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText("tiago.ferreira@adcca.pt").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("912100005").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("999888773").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("11100005ZZ20").length).toBeGreaterThanOrEqual(1);
	});

	it("should render all five optional document upload slots", async () => {
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Tiago Ferreira").length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText("Cartão de Cidadão").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Cédula de Treinador (TPTD)").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Licença UEFA").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Fotografia").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Registo Criminal").length).toBeGreaterThanOrEqual(1);
	});

	it("should render sports as badges", async () => {
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Futsal").length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText("Voleibol").length).toBeGreaterThanOrEqual(1);
	});

	it("should enter edit mode and show save/cancel", async () => {
		const user = userEvent.setup();
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByText("Editar")[0] as HTMLElement);

		expect(screen.getAllByText("Guardar").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText(/Cancelar edição/).length).toBeGreaterThanOrEqual(1);
	});

	it("should cancel edit mode", async () => {
		const user = userEvent.setup();
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByText("Editar")[0] as HTMLElement);
		await user.click(screen.getByText(/Cancelar edição/));

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should call updateCoach on save", async () => {
		const user = userEvent.setup();
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByText("Editar")[0] as HTMLElement);
		await user.click(screen.getAllByText("Guardar")[0] as HTMLElement);

		await waitFor(() => {
			expect(mockUpdateCoach).toHaveBeenCalledWith(
				"cc000001-0000-0000-0000-000000000005",
				expect.objectContaining({ givenName: "Tiago", familyName: "Ferreira" }),
			);
		});
	});

	it("keeps the edits in the form when a document is uploaded", async () => {
		const user = userEvent.setup();
		render(<CoachDetailPage />);
		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});
		await user.click(screen.getAllByText("Editar")[0] as HTMLElement);
		const phone = screen.getByDisplayValue("912100005");
		await user.clear(phone);
		await user.type(phone, "913333333");

		const callsBefore = vi.mocked(fetchCoachById).mock.calls.length;
		await user.click(screen.getByText("carregar Cartão de Cidadão"));

		await waitFor(() => {
			expect(vi.mocked(fetchCoachById).mock.calls.length).toBe(callsBefore + 1);
		});
		expect(screen.getByDisplayValue("913333333")).toBeInTheDocument();
	});

	it("should navigate back when clicking back link", async () => {
		const user = userEvent.setup();
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("← Voltar à equipa técnica").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByText("← Voltar à equipa técnica")[0] as HTMLElement);
		expect(mockNavigate).toHaveBeenCalledWith("/admin/equipa-tecnica");
	});

	async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>) {
		await waitFor(() => {
			expect(screen.getAllByText("Eliminar").length).toBeGreaterThanOrEqual(1);
		});
		await user.click(screen.getAllByText("Eliminar")[0] as HTMLElement);
		await waitFor(() => {
			expect(screen.getAllByText("Eliminar treinador").length).toBeGreaterThanOrEqual(1);
		});
	}

	it("should call deleteCoach and navigate back on delete confirm", async () => {
		const user = userEvent.setup();
		mockDeleteCoach.mockResolvedValue(undefined);

		render(<CoachDetailPage />);
		await openDeleteDialog(user);

		await user.click(
			screen.getAllByText("Eliminar")[screen.getAllByText("Eliminar").length - 1] as HTMLElement,
		);

		await waitFor(() => {
			expect(mockDeleteCoach).toHaveBeenCalledWith("cc000001-0000-0000-0000-000000000005");
			expect(mockNavigate).toHaveBeenCalledWith("/admin/equipa-tecnica");
		});
	});

	it("should not delete when confirm is cancelled", async () => {
		const user = userEvent.setup();

		render(<CoachDetailPage />);
		await openDeleteDialog(user);

		await user.click(screen.getByText("Cancelar"));

		expect(mockDeleteCoach).not.toHaveBeenCalled();
	});
});
