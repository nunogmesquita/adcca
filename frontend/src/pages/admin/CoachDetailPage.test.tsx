import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoachDetailPage } from "./CoachDetailPage";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", () => ({
	useParams: () => ({ id: "cc000001-0000-0000-0000-000000000005" }),
	useNavigate: () => mockNavigate,
}));

const mockUpdateCoach = vi.fn();
const mockDeleteCoach = vi.fn();

vi.mock("../../api/admin", () => ({
	fetchCoachById: vi.fn().mockResolvedValue({
		id: "cc000001-0000-0000-0000-000000000005",
		name: "Tiago Ferreira",
		birthDate: "1985-07-19",
		specialities: ["Futsal", "Voleibol"],
		phone: "912100005",
		email: "tiago.ferreira@adcca.pt",
		nif: "999888773",
		cc: "11100005ZZ20",
	}),
	fetchCoaches: vi.fn().mockResolvedValue([
		{
			id: "cc000001-0000-0000-0000-000000000001",
			name: "Ricardo Pinto",
			specialities: ["Futsal"],
			birthDate: null,
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000002",
			name: "Filipa Sousa",
			specialities: ["Voleibol"],
			birthDate: null,
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000003",
			name: "Bruno Carvalho",
			specialities: ["Xadrez"],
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
			specialities: ["Futsal", "Voleibol"],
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

	it("should render specialities as badges", async () => {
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
		expect(screen.getAllByText("Cancelar").length).toBeGreaterThanOrEqual(1);
	});

	it("should cancel edit mode", async () => {
		const user = userEvent.setup();
		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByText("Editar")[0] as HTMLElement);
		await user.click(screen.getAllByText("Cancelar")[0] as HTMLElement);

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
				expect.objectContaining({ name: "Tiago Ferreira" }),
			);
		});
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

	it("should call deleteCoach and navigate back on delete confirm", async () => {
		const user = userEvent.setup();
		mockDeleteCoach.mockResolvedValue(undefined);

		render(<CoachDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Eliminar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByText("Eliminar")[0] as HTMLElement);

		// Dialog appears — click the confirm Eliminar button
		await waitFor(() => {
			expect(screen.getAllByText("Eliminar treinador").length).toBeGreaterThanOrEqual(1);
		});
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

		await waitFor(() => {
			expect(screen.getAllByText("Eliminar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByText("Eliminar")[0] as HTMLElement);

		// Dialog appears — click Cancelar
		await waitFor(() => {
			expect(screen.getAllByText("Eliminar treinador").length).toBeGreaterThanOrEqual(1);
		});
		await user.click(screen.getByText("Cancelar"));

		expect(mockDeleteCoach).not.toHaveBeenCalled();
	});
});
