import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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
		fullName: "Tiago Ferreira",
		kind: "COACH",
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
			fullName: "Tiago Ferreira",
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
				expect.objectContaining({ fullName: "Tiago Ferreira" }),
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
			expect(
				screen.getAllByRole("button", { name: "Voltar à equipa técnica" }).length,
			).toBeGreaterThanOrEqual(1);
		});

		await user.click(
			screen.getAllByRole("button", { name: "Voltar à equipa técnica" })[0] as HTMLElement,
		);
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

	describe("kind", () => {
		const person = (overrides: object) => ({
			id: "cc000001-0000-0000-0000-000000000005",
			name: "Tiago Ferreira",
			fullName: "Tiago Ferreira",
			kind: "COACH",
			sports: ["Voleibol"],
			documents: [],
			staffRoles: [],
			...overrides,
		});

		it("asks before turning a coach into staff, then sends the kind and the roles", async () => {
			const user = userEvent.setup();
			vi.mocked(fetchCoachById).mockResolvedValueOnce(person({}) as never);
			render(<CoachDetailPage />);
			await user.click((await screen.findAllByText("Editar"))[0] as HTMLElement);

			await user.click(screen.getByLabelText("Staff (sem acesso à plataforma)"));
			await user.click(screen.getByLabelText("Fisioterapeuta"));
			await user.click(screen.getAllByText("Guardar")[0] as HTMLElement);

			expect(mockUpdateCoach).not.toHaveBeenCalled();
			expect(screen.getByText("Passar a staff?")).toBeInTheDocument();
			await user.click(screen.getByRole("button", { name: "Confirmar" }));

			await waitFor(() =>
				expect(mockUpdateCoach).toHaveBeenCalledWith(
					"cc000001-0000-0000-0000-000000000005",
					expect.objectContaining({
						kind: "STAFF",
						staffRoles: [{ function: "FISIOTERAPEUTA", label: null }],
					}),
				),
			);
		});

		it("does not save a staff person without a role", async () => {
			const user = userEvent.setup();
			vi.mocked(fetchCoachById).mockResolvedValueOnce(person({}) as never);
			render(<CoachDetailPage />);
			await user.click((await screen.findAllByText("Editar"))[0] as HTMLElement);

			await user.click(screen.getByLabelText("Staff (sem acesso à plataforma)"));
			await user.click(screen.getAllByText("Guardar")[0] as HTMLElement);

			expect(screen.queryByText("Passar a staff?")).toBeNull();
			expect(mockUpdateCoach).not.toHaveBeenCalled();
		});

		it("saves other edits without a question when the kind stays", async () => {
			const user = userEvent.setup();
			vi.mocked(fetchCoachById).mockResolvedValueOnce(person({}) as never);
			render(<CoachDetailPage />);
			await user.click((await screen.findAllByText("Editar"))[0] as HTMLElement);
			await user.click(screen.getAllByText("Guardar")[0] as HTMLElement);

			await waitFor(() => expect(mockUpdateCoach).toHaveBeenCalled());
			expect(mockUpdateCoach.mock.calls[0][1].staffRoles).toBeUndefined();
		});

		it("lists a staff person's roles", async () => {
			vi.mocked(fetchCoachById).mockResolvedValueOnce(
				person({ kind: "STAFF", staffRoles: [{ function: "ENFERMEIRO", label: null }] }) as never,
			);
			render(<CoachDetailPage />);

			expect(await screen.findByText("Funções do staff")).toBeInTheDocument();
			expect(screen.getByText("Enfermeiro")).toBeInTheDocument();
		});
	});

	describe("licences", () => {
		const coachWith = (overrides: object) => ({
			id: "cc000001-0000-0000-0000-000000000005",
			name: "Tiago Ferreira",
			fullName: "Tiago Ferreira",
			sports: ["Futsal", "Voleibol"],
			documents: [],
			...overrides,
		});

		it("shows the licence section and documents only for a coach who trains Futsal", async () => {
			vi.mocked(fetchCoachById).mockResolvedValueOnce(coachWith({}) as never);
			render(<CoachDetailPage />);
			expect(await screen.findByText("Licenças de treinador")).toBeInTheDocument();
			expect(screen.getByText("Cédula de Treinador (TPTD)")).toBeInTheDocument();
			cleanup();

			vi.mocked(fetchCoachById).mockResolvedValueOnce(coachWith({ sports: ["Voleibol"] }) as never);
			render(<CoachDetailPage />);
			await screen.findAllByText("Tiago Ferreira");
			expect(screen.queryByText("Licenças de treinador")).toBeNull();
			expect(screen.queryByText("Cédula de Treinador (TPTD)")).toBeNull();
			expect(screen.queryByText("Licença UEFA")).toBeNull();
		});

		it("asks before removing Futsal from a coach with licence data, then hides the licence", async () => {
			const user = userEvent.setup();
			vi.mocked(fetchCoachById).mockResolvedValueOnce(
				coachWith({ tptdNumber: "TPTD-1", tptdGrade: "GRAU_II" }) as never,
			);
			render(<CoachDetailPage />);
			await user.click((await screen.findAllByText("Editar"))[0] as HTMLElement);

			const futsal = screen.getAllByText("Futsal")[0] as HTMLElement;
			await user.click(futsal.querySelector("button") as HTMLElement);
			expect(screen.getByText(/documentos TPTD e UEFA/)).toBeInTheDocument();
			expect(screen.getByText("Licenças de treinador")).toBeInTheDocument();

			await user.click(screen.getByRole("button", { name: "Remover Futsal" }));
			expect(screen.queryByText("Licenças de treinador")).toBeNull();
		});

		it("removes Futsal without asking when there is no licence data", async () => {
			const user = userEvent.setup();
			vi.mocked(fetchCoachById).mockResolvedValueOnce(coachWith({}) as never);
			render(<CoachDetailPage />);
			await user.click((await screen.findAllByText("Editar"))[0] as HTMLElement);

			const futsal = screen.getAllByText("Futsal")[0] as HTMLElement;
			await user.click(futsal.querySelector("button") as HTMLElement);

			expect(screen.queryByText(/documentos TPTD e UEFA/)).toBeNull();
			expect(screen.queryByText("Licenças de treinador")).toBeNull();
		});
	});

	describe("Gestor de Segurança", () => {
		const manager = {
			id: "cc000001-0000-0000-0000-000000000005",
			name: "Tiago Ferreira",
			fullName: "Tiago Ferreira",
			kind: "COACH",
			sports: ["Voleibol"],
			staffRoles: [],
			securityManager: true,
			documents: [{ id: "d1", docType: "SBV_DIPLOMA", fileName: "sbv.pdf" }],
		} as never;

		it("offers the security documents only once the flag is saved", async () => {
			vi.mocked(fetchCoachById).mockResolvedValueOnce({
				...(manager as object),
				securityManager: false,
			} as never);
			render(<CoachDetailPage />);
			const [edit] = await screen.findAllByText("Editar");
			expect(screen.queryByText("Diploma SBV")).toBeNull();

			await userEvent.click(edit as HTMLElement);
			await userEvent.click(screen.getByLabelText("Gestor de Segurança"));
			expect(screen.queryByText("Diploma SBV")).toBeNull();
		});

		it("asks before unticking someone with security documents, then saves it", async () => {
			vi.mocked(fetchCoachById).mockResolvedValueOnce(manager);
			mockUpdateCoach.mockResolvedValue({
				...(manager as object),
				securityManager: false,
				documents: [],
			});
			render(<CoachDetailPage />);
			expect(await screen.findByText("Diploma SBV")).toBeInTheDocument();

			await userEvent.click(screen.getAllByText("Editar")[0] as HTMLElement);
			await userEvent.click(screen.getByLabelText("Gestor de Segurança"));
			await userEvent.click(await screen.findByRole("button", { name: "Remover" }));
			await userEvent.click(screen.getAllByText("Guardar")[0] as HTMLElement);

			await waitFor(() =>
				expect(mockUpdateCoach).toHaveBeenCalledWith(
					expect.any(String),
					expect.objectContaining({ securityManager: false }),
				),
			);
		});

		it("keeps the flag when the question is cancelled", async () => {
			vi.mocked(fetchCoachById).mockResolvedValueOnce(manager);
			render(<CoachDetailPage />);
			await screen.findByText("Diploma SBV");

			await userEvent.click(screen.getAllByText("Editar")[0] as HTMLElement);
			await userEvent.click(screen.getByLabelText("Gestor de Segurança"));
			const dialog = await screen.findByRole("dialog");
			await userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

			expect(screen.getByLabelText("Gestor de Segurança")).toBeChecked();
		});
	});
});
