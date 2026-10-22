import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AthleteDetailPage } from "./AthleteDetailPage";

const mockNavigate = vi.fn();

vi.mock("react-router", () => ({
	useParams: () => ({ id: "ath-1" }),
	useNavigate: () => mockNavigate,
}));

const mockUpdateAthlete = vi.fn();
const mockSetPhysicalConsent = vi.fn();

const baseAthlete = {
	id: "ath-1",
	name: "Diogo Mendes",
	birthDate: "2012-06-14",
	gender: "M",
	schoolYear: "ANO_9",
	phone: "916333444",
	nif: "999888773",
	cc: "12345678ZZ30",
	ccValidity: "2030-12-31",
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
					activityId: null,
					sport: "Xadrez",
					level: "Competição",
					status: "ACTIVE",
				},
				{
					enrollmentId: "enr-2",
					activityId: null,
					sport: "Voleibol",
					level: "Iniciadas",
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
	photoUrl: null,
	physicalConsent: false,
	createdAt: "2026-06-01T10:00:00Z",
};

const mockFetchAthleteById = vi.fn().mockResolvedValue(baseAthlete);
const mockFetchAthleteTeams = vi.fn().mockResolvedValue([]);

const mockFetchAthletePayments = vi
	.fn()
	.mockResolvedValue({ athleteId: "ath-1", athleteName: "Diogo Mendes", enrollments: [] });

vi.mock("@/api/admin", () => ({
	fetchAthleteById: (...args: unknown[]) => mockFetchAthleteById(...args),
	fetchAthleteTeams: (...args: unknown[]) => mockFetchAthleteTeams(...args),
	updateAthlete: (...args: unknown[]) => mockUpdateAthlete(...args),
	setPhysicalConsent: (...args: unknown[]) => mockSetPhysicalConsent(...args),
	fetchAthletePayments: (...args: unknown[]) => mockFetchAthletePayments(...args),
}));

const mockFetchTeams = vi.fn().mockResolvedValue([]);
const mockAddAthletesToTeam = vi.fn();
const mockRemoveAthleteFromTeam = vi.fn();

vi.mock("@/api/teams", () => ({
	fetchTeams: (...args: unknown[]) => mockFetchTeams(...args),
	addAthletesToTeam: (...args: unknown[]) => mockAddAthletesToTeam(...args),
	removeAthleteFromTeam: (...args: unknown[]) => mockRemoveAthleteFromTeam(...args),
}));

const mockDownloadModelo2 = vi.fn().mockResolvedValue(undefined);
const mockPrintModelo2 = vi.fn().mockResolvedValue(undefined);
vi.mock("@/utils/fillModelo2", () => ({
	downloadModelo2: (...args: unknown[]) => mockDownloadModelo2(...args),
	printModelo2: (...args: unknown[]) => mockPrintModelo2(...args),
}));

const mockDownloadExameMedico = vi.fn().mockResolvedValue(undefined);
const mockPrintExameMedico = vi.fn().mockResolvedValue(undefined);
vi.mock("@/utils/fillExameMedico", () => ({
	downloadExameMedico: (...args: unknown[]) => mockDownloadExameMedico(...args),
	printExameMedico: (...args: unknown[]) => mockPrintExameMedico(...args),
	isEligibleForExameMedico: (birthDate: string) => {
		const year = Number(birthDate.split("-")[0]);
		return year <= 2020;
	},
}));

vi.mock("@/api/athletes", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

describe("AthleteDetailPage", () => {
	afterEach(() => cleanup());

	beforeEach(() => {
		mockNavigate.mockClear();
		mockUpdateAthlete.mockClear();
		mockFetchAthleteById.mockClear();
		mockFetchTeams.mockClear();
		mockFetchAthleteTeams.mockClear();
		mockAddAthletesToTeam.mockClear();
		mockRemoveAthleteFromTeam.mockClear();
		mockDownloadModelo2.mockClear();
		mockPrintModelo2.mockClear();
		mockDownloadExameMedico.mockClear();
		mockPrintExameMedico.mockClear();
		mockFetchAthletePayments.mockClear();
		mockFetchAthleteById.mockResolvedValue(baseAthlete);
		mockFetchTeams.mockResolvedValue([]);
		mockFetchAthleteTeams.mockResolvedValue([]);
		mockFetchAthletePayments.mockResolvedValue({
			athleteId: "ath-1",
			athleteName: "Diogo Mendes",
			enrollments: [],
		});
		mockUpdateAthlete.mockResolvedValue({
			...baseAthlete,
			enrollmentHistory: [],
			siblings: [],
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

	it("lets the admin record the physical monitoring declaration", async () => {
		mockSetPhysicalConsent.mockResolvedValue({ ...baseAthlete, physicalConsent: true });
		render(<AthleteDetailPage />);

		const toggle = await screen.findByRole("switch", {
			name: "Autorização para a monitorização física",
		});
		expect(toggle).toHaveAttribute("aria-checked", "false");
		await userEvent.click(toggle);

		await waitFor(() => expect(mockSetPhysicalConsent).toHaveBeenCalledWith("ath-1", true));
		await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
	});

	it("should render parent information", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Sofia Mendes").length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText("sofia@email.com").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Tutor/a legal").length).toBeGreaterThanOrEqual(1);
	});

	it("should render enrollment history", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText(/Época 2026\/2027/).length).toBeGreaterThanOrEqual(1);
		});

		expect(screen.getAllByText(/Xadrez/).length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText(/Voleibol/).length).toBeGreaterThanOrEqual(1);
	});

	it("should show documents section with upload area", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getByText("Cartão de Cidadão")).toBeInTheDocument();
		});
	});

	it("should show avatar with initial", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("D").length).toBeGreaterThanOrEqual(1);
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
		expect(screen.getAllByText(/Cancelar edição/).length).toBeGreaterThanOrEqual(1);
	});

	it("should cancel edit mode", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Editar").length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getByText("Editar"));
		await user.click(screen.getByText(/Cancelar edição/));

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
		expect(mockNavigate).toHaveBeenCalledWith("/admin/atletas");
	});

	describe("Equipas section", () => {
		const futsalTeam = {
			id: "team-1",
			name: "Benjamins A",
			activityId: "act-1",
			sport: "Futsal",
			level: "Benjamins",
			coach: null,
			athletes: [],
			schedule: [],
		};

		const futsalMembership = {
			teamId: "team-1",
			teamName: "Benjamins A",
			activityId: "act-1",
			sport: "Futsal",
			level: "Benjamins",
			season: "2026/2027",
			jerseyNumber: 7,
			position: "PIVOT",
		};

		const athleteWithFutsal = {
			...baseAthlete,
			enrollmentHistory: [
				{
					submissionId: "sub-1",
					season: "2026/2027",
					selections: [
						{
							enrollmentId: "enr-1",
							activityId: null,
							sport: "Futsal",
							level: "Benjamins",
							status: "ACTIVE",
						},
					],
					hasSibling: false,
					isCoachChild: false,
					createdAt: "2026-07-03T11:00:00Z",
				},
			],
		};

		it("should show 'Sem inscrições ativas' when athlete has no active enrollments", async () => {
			mockFetchAthleteById.mockResolvedValue({
				...baseAthlete,
				enrollmentHistory: [],
			});
			render(<AthleteDetailPage />);

			await waitFor(() => {
				expect(screen.getByText("Sem inscrições ativas.")).toBeInTheDocument();
			});
		});

		it("should show team dropdown for active enrollment sport", async () => {
			mockFetchAthleteById.mockResolvedValue(athleteWithFutsal);
			mockFetchTeams.mockResolvedValue([futsalTeam]);
			render(<AthleteDetailPage />);

			await waitFor(() => {
				expect(screen.getByRole("combobox")).toBeInTheDocument();
			});

			expect(screen.getByRole("option", { name: /Benjamins A/ })).toBeInTheDocument();
			expect(mockFetchTeams).toHaveBeenCalledWith("Futsal");
		});

		it("should also offer the teams of other levels of the sport", async () => {
			const wrongLevelTeam = {
				...futsalTeam,
				id: "team-2",
				name: "Traquinas A",
				level: "Traquinas",
			};
			mockFetchAthleteById.mockResolvedValue(athleteWithFutsal);
			mockFetchTeams.mockResolvedValue([futsalTeam, wrongLevelTeam]);
			render(<AthleteDetailPage />);

			await waitFor(() => {
				expect(screen.getByRole("option", { name: /Benjamins A/ })).toBeInTheDocument();
			});

			expect(screen.getByRole("option", { name: /Traquinas A/ })).toBeInTheDocument();
		});

		it("should not show dropdown for cancelled enrollments", async () => {
			mockFetchAthleteById.mockResolvedValue({
				...baseAthlete,
				enrollmentHistory: [
					{
						submissionId: "sub-1",
						season: "2026/2027",
						selections: [
							{
								enrollmentId: "enr-1",
								activityId: null,
								sport: "Futsal",
								level: "Benjamins",
								status: "CANCELLED",
							},
						],
						hasSibling: false,
						isCoachChild: false,
						createdAt: "2026-07-03T11:00:00Z",
					},
				],
			});
			mockFetchTeams.mockResolvedValue([futsalTeam]);
			render(<AthleteDetailPage />);

			await waitFor(() => {
				expect(screen.getByText("Sem inscrições ativas.")).toBeInTheDocument();
			});

			expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		});

		it("should show current team as selected in dropdown, from the server's membership", async () => {
			mockFetchAthleteById.mockResolvedValue(athleteWithFutsal);
			// The team list does not carry the athlete: only the server's membership says where they are.
			mockFetchTeams.mockResolvedValue([futsalTeam]);
			mockFetchAthleteTeams.mockResolvedValue([futsalMembership]);
			render(<AthleteDetailPage />);

			await waitFor(() => {
				const select = screen.getByRole("combobox");
				expect((select as HTMLSelectElement).value).toBe("team-1");
			});
		});

		it("should show the shirt number and position in the team", async () => {
			mockFetchAthleteById.mockResolvedValue(athleteWithFutsal);
			mockFetchTeams.mockResolvedValue([futsalTeam]);
			mockFetchAthleteTeams.mockResolvedValue([futsalMembership]);
			render(<AthleteDetailPage />);

			expect(await screen.findByText("Nº 7 · Pivô")).toBeInTheDocument();
		});

		it("should call addAthletesToTeam when selecting a team", async () => {
			const user = userEvent.setup();
			mockFetchAthleteById.mockResolvedValue(athleteWithFutsal);
			mockFetchTeams.mockResolvedValue([futsalTeam]);
			mockAddAthletesToTeam.mockResolvedValue({
				...futsalTeam,
				athletes: [
					{
						id: "ath-1",
						name: "Diogo Mendes",
						birthDate: "2012-06-14",
						gender: "M",
						jerseyNumber: null,
					},
				],
			});
			render(<AthleteDetailPage />);

			await waitFor(() => {
				expect(screen.getByRole("combobox")).toBeInTheDocument();
			});

			await user.selectOptions(screen.getByRole("combobox"), "team-1");

			await waitFor(() => {
				expect(mockAddAthletesToTeam).toHaveBeenCalledWith("team-1", { athleteIds: ["ath-1"] });
			});
			// The athlete's teams are read again from the server.
			await waitFor(() => expect(mockFetchAthleteTeams).toHaveBeenCalledTimes(2));
		});

		it("should call removeAthleteFromTeam when deselecting a team", async () => {
			const user = userEvent.setup();
			mockFetchAthleteById.mockResolvedValue(athleteWithFutsal);
			mockFetchTeams.mockResolvedValue([futsalTeam]);
			mockFetchAthleteTeams.mockResolvedValue([{ ...futsalMembership, jerseyNumber: null }]);
			mockRemoveAthleteFromTeam.mockResolvedValue(undefined);
			render(<AthleteDetailPage />);

			await waitFor(() => {
				const select = screen.getByRole("combobox");
				expect((select as HTMLSelectElement).value).toBe("team-1");
			});

			await user.selectOptions(screen.getByRole("combobox"), "");

			await waitFor(() => {
				expect(mockRemoveAthleteFromTeam).toHaveBeenCalledWith("team-1", "ath-1");
			});
		});
	});

	// ── Exame Médico button ────────────────────────────────────────────────

	describe("Exame Médico", () => {
		// baseAthlete has birthDate "2012-06-14" → year 2012 ≤ 2020 → eligible

		it("shows 'Exame Médico' button when athlete is ≥6 years old", async () => {
			render(<AthleteDetailPage />);
			await waitFor(() =>
				expect(screen.getAllByText("Diogo Mendes").length).toBeGreaterThanOrEqual(1),
			);
			expect(screen.getByRole("button", { name: "Exame Médico" })).toBeInTheDocument();
		});

		it("does not show 'Exame Médico' button when athlete is under 6", async () => {
			mockFetchAthleteById.mockResolvedValue({
				...baseAthlete,
				birthDate: "2022-05-01", // year 2022 > 2020 → not eligible in mock
			});
			render(<AthleteDetailPage />);
			await waitFor(() =>
				expect(screen.getAllByText("Diogo Mendes").length).toBeGreaterThanOrEqual(1),
			);
			expect(screen.queryByRole("button", { name: "Exame Médico" })).not.toBeInTheDocument();
		});

		it("opens exame médico picker dialog on button click", async () => {
			const user = userEvent.setup();
			render(<AthleteDetailPage />);
			await user.click(await screen.findByRole("button", { name: "Exame Médico" }));
			expect(screen.getByText("Imprimir")).toBeInTheDocument();
			expect(screen.getByText("Descarregar PDF")).toBeInTheDocument();
		});

		it("calls printExameMedico when 'Imprimir' is clicked in the picker", async () => {
			const user = userEvent.setup();
			render(<AthleteDetailPage />);
			await user.click(await screen.findByRole("button", { name: "Exame Médico" }));
			await user.click(screen.getByText("Imprimir"));
			await waitFor(() => expect(mockPrintExameMedico).toHaveBeenCalledTimes(1));
			expect(mockPrintExameMedico).toHaveBeenCalledWith(
				expect.objectContaining({ athleteName: "Diogo Mendes" }),
			);
		});

		it("calls downloadExameMedico when 'Descarregar PDF' is clicked", async () => {
			const user = userEvent.setup();
			render(<AthleteDetailPage />);
			await user.click(await screen.findByRole("button", { name: "Exame Médico" }));
			await user.click(screen.getByText("Descarregar PDF"));
			await waitFor(() => expect(mockDownloadExameMedico).toHaveBeenCalledTimes(1));
			expect(mockDownloadExameMedico).toHaveBeenCalledWith(
				expect.objectContaining({ athleteName: "Diogo Mendes" }),
			);
		});

		it("closes picker when 'Cancelar' is clicked", async () => {
			const user = userEvent.setup();
			render(<AthleteDetailPage />);
			await user.click(await screen.findByRole("button", { name: "Exame Médico" }));
			expect(screen.getByText("Descarregar PDF")).toBeInTheDocument();
			await user.click(screen.getByText("Cancelar"));
			expect(screen.queryByText("Descarregar PDF")).not.toBeInTheDocument();
		});
	});
});
