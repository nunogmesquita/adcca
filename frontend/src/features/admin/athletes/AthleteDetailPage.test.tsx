import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActiveSeasonContext } from "@/contexts/ActiveSeasonContext";
import { PanelBaseProvider, ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { AthleteDetailPage } from "./AthleteDetailPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchActiveSeason: vi.fn().mockRejectedValue(new Error("not under test")),
}));
vi.mock("@/api/coGuardians", async (original) => ({
	...(await original<typeof import("@/api/coGuardians")>()),
	fetchCoGuardians: vi.fn().mockRejectedValue(new Error("not under test")),
}));
vi.mock("@/api/coachFamily", async (original) => ({
	...(await original<typeof import("@/api/coachFamily")>()),
	fetchAthleteCoachFamily: vi.fn().mockRejectedValue(new Error("not under test")),
}));
const emdApi = vi.hoisted(() => ({
	fetchAvailability: vi.fn().mockRejectedValue(new Error("not under test")),
	fetchEmd: vi.fn(),
	saveEmd: vi.fn(),
	fetchModelo2: vi.fn(),
	saveModelo2: vi.fn(),
}));
vi.mock("@/api/coachPhysical", async (original) => ({
	...(await original<typeof import("@/api/coachPhysical")>()),
	...emdApi,
}));
vi.mock("@/api/equipment", async (original) => ({
	...(await original<typeof import("@/api/equipment")>()),
	fetchAllEquipmentOrders: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const mockNavigate = vi.fn();

const route = vi.hoisted(() => ({ search: new URLSearchParams(), key: "default" }));
vi.mock("react-router", () => ({
	Link: ({ children }: { children: unknown }) => children,
	useParams: () => ({ id: "ath-1" }),
	useNavigate: () => mockNavigate,
	useLocation: () => ({ key: route.key }),
	useSearchParams: () => [route.search, vi.fn()],
}));

const mockUpdateAthlete = vi.fn();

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
	createdAt: "2026-06-01T10:00:00Z",
};

const mockFetchAthleteById = vi.fn().mockResolvedValue(baseAthlete);
const mockFetchAthleteTeams = vi.fn().mockResolvedValue([]);

const mockFetchAthletePayments = vi
	.fn()
	.mockResolvedValue({ athleteId: "ath-1", athleteName: "Diogo Mendes", enrollments: [] });

vi.mock("@/api/athletes", () => ({
	fetchAthleteById: (...args: unknown[]) => mockFetchAthleteById(...args),
	fetchAthleteTeams: (...args: unknown[]) => mockFetchAthleteTeams(...args),
	updateAthlete: (...args: unknown[]) => mockUpdateAthlete(...args),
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

vi.mock("@/api/athleteLifecycle", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/athleteLifecycle")>()),
	fetchAthleteHistory: vi.fn().mockResolvedValue([]),
}));

const mockRequestCcRenewal = vi.fn();
vi.mock("@/api/adminNotifications", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/adminNotifications")>()),
	requestCcRenewal: (...args: unknown[]) => mockRequestCcRenewal(...args),
}));

vi.mock("@/api/suspensions", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/suspensions")>()),
	fetchSuspensionsByAthlete: vi.fn().mockResolvedValue([]),
	fetchSuspensionsByParent: vi.fn().mockResolvedValue([]),
}));

const asCoach = () =>
	render(
		<PanelBaseProvider base="/treinador">
			<ReadOnlyProvider readOnly>
				<AthleteDetailPage />
			</ReadOnlyProvider>
		</PanelBaseProvider>,
	);

describe("AthleteDetailPage", () => {
	afterEach(() => cleanup());

	beforeEach(() => {
		emdApi.fetchAvailability.mockReset().mockRejectedValue(new Error("not under test"));
		emdApi.fetchEmd
			.mockReset()
			.mockResolvedValue({ applies: true, status: "TODO", season: "2026/2027" });
		emdApi.saveEmd.mockReset();
		emdApi.fetchModelo2
			.mockReset()
			.mockResolvedValue({ applies: true, status: "PENDING", season: "2026/2027" });
		emdApi.saveModelo2.mockReset();
		mockNavigate.mockClear();
		mockUpdateAthlete.mockClear();
		mockFetchAthleteById.mockClear();
		mockFetchTeams.mockClear();
		mockFetchAthleteTeams.mockClear();
		mockAddAthletesToTeam.mockClear();
		mockRemoveAthleteFromTeam.mockClear();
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

	it("lets the admin set this season's EMD from a button at the top", async () => {
		emdApi.saveEmd.mockResolvedValue({ applies: true, status: "DONE", season: "2026/2027" });
		render(<AthleteDetailPage />);
		await userEvent.click(await screen.findByRole("button", { name: "EMD Por fazer" }));
		await userEvent.click(screen.getByRole("button", { name: "Feito" }));
		expect(emdApi.saveEmd).toHaveBeenCalledWith("ath-1", { status: "DONE" });
		expect(screen.queryByRole("region", { name: "Exame médico-desportivo" })).toBeNull();
	});

	it("lets the admin mark this season's Modelo 2 handed in", async () => {
		emdApi.saveModelo2.mockResolvedValue({
			applies: true,
			status: "DELIVERED",
			season: "2026/2027",
		});
		render(<AthleteDetailPage />);
		await userEvent.click(await screen.findByRole("button", { name: "Modelo 2 Por entregar" }));
		await userEvent.click(screen.getByRole("button", { name: "Entregue" }));
		expect(emdApi.saveModelo2).toHaveBeenCalledWith("ath-1", { status: "DELIVERED" });
		expect(screen.getByRole("button", { name: "Modelo 2 Entregue" })).toBeInTheDocument();
	});

	it("offers neither for an archived athlete, who has to be restored first", async () => {
		mockFetchAthleteById.mockResolvedValue({ ...baseAthlete, deletedAt: "2026-12-01T10:00:00Z" });
		render(<AthleteDetailPage />);
		expect(await screen.findByRole("button", { name: "Repor" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /^(EMD|Modelo 2)/ })).toBeNull();
		expect(emdApi.fetchEmd).not.toHaveBeenCalled();
	});

	it("keeps both as cards on the coach's page", async () => {
		emdApi.fetchAvailability.mockResolvedValue({
			allSeasons: true,
			canEdit: true,
			injury: null,
			attendance: { sessions: 0, attended: 0, percent: 0 },
		});
		asCoach();
		expect(
			await screen.findByRole("region", { name: "Exame médico-desportivo" }),
		).toBeInTheDocument();
		expect(await screen.findByRole("region", { name: "Modelo 2" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /^EMD/ })).toBeNull();
	});

	it("shows Disponibilidade to a coach, and not to the admin", async () => {
		emdApi.fetchAvailability.mockResolvedValue({
			allSeasons: true,
			canEdit: true,
			injury: null,
			attendance: { sessions: 4, attended: 3, percent: 75 },
		});
		asCoach();
		expect(await screen.findByRole("heading", { name: "Disponibilidade" })).toBeInTheDocument();

		cleanup();
		emdApi.fetchAvailability.mockClear();
		render(<AthleteDetailPage />);
		await screen.findAllByText("Diogo Mendes");
		expect(emdApi.fetchAvailability).not.toHaveBeenCalled();
	});

	it("shows Presenças esta época to a coach, and not to the admin", async () => {
		mockFetchAthleteTeams.mockResolvedValue([
			{ teamId: "t1", teamName: "Iniciação", sport: "Dança Criativa", sessions: 12, attended: 9 },
		]);
		asCoach();
		expect(await screen.findByText("9 de 12 treinos")).toBeInTheDocument();

		cleanup();
		render(
			<ActiveSeasonContext.Provider
				value={{ status: "active", activeSeason: "2026/2027", refresh: vi.fn() }}
			>
				<AthleteDetailPage />
			</ActiveSeasonContext.Provider>,
		);
		await screen.findAllByText("Diogo Mendes");
		await waitFor(() => expect(mockFetchAthleteTeams).toHaveBeenCalledTimes(2));
		expect(screen.queryByText("9 de 12 treinos")).not.toBeInTheDocument();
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
			expect(screen.getByText("Documento de identificação")).toBeInTheDocument();
		});
	});

	it("shows the two initials in the avatar", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("DM").length).toBeGreaterThanOrEqual(1);
		});
	});

	it("should render siblings section with sibling names", async () => {
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByText("Maria Mendes").length).toBeGreaterThanOrEqual(1);
		});
	});

	it("edits the personal data in its own dialog", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await user.click(await screen.findByRole("button", { name: "Editar dados pessoais" }));

		const dialog = screen.getByRole("dialog", { name: "Editar dados pessoais" });
		expect(within(dialog).getByRole("button", { name: "Guardar" })).toBeInTheDocument();
		expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
	});

	it("closes the dialog at once when nothing changed", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await user.click(await screen.findByRole("button", { name: "Editar dados pessoais" }));
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
		expect(mockUpdateAthlete).not.toHaveBeenCalled();
	});

	it("saves the guardian section through updateAthlete", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await user.click(await screen.findByRole("button", { name: "Editar encarregado de educação" }));
		await user.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => {
			expect(mockUpdateAthlete).toHaveBeenCalledWith(
				"ath-1",
				expect.objectContaining({ name: "Diogo Mendes", gender: "M" }),
			);
		});
		await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
	});

	it("goes back to the athletes list when the page was opened directly", async () => {
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Voltar" }).length).toBeGreaterThanOrEqual(1);
		});

		await user.click(screen.getAllByRole("button", { name: "Voltar" })[0] as HTMLElement);
		expect(mockNavigate).toHaveBeenCalledWith("/admin/atletas");
	});

	it("goes back to the page it was opened from, such as the coach's Plantel", async () => {
		route.key = "from-plantel";
		const user = userEvent.setup();
		render(<AthleteDetailPage />);

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Voltar" }).length).toBeGreaterThanOrEqual(1);
		});
		await user.click(screen.getAllByRole("button", { name: "Voltar" })[0] as HTMLElement);
		expect(mockNavigate).toHaveBeenCalledWith(-1);
		route.key = "default";
	});

	it("asks the parent for a new CC after the same confirmation as the bell", async () => {
		const user = userEvent.setup();
		mockRequestCcRenewal.mockResolvedValue({
			requestedAt: "2026-12-14T10:00:00Z",
			emailSent: true,
		});
		mockFetchAthleteById.mockResolvedValue({ ...baseAthlete, ccStatus: "EXPIRING" });
		render(<AthleteDetailPage />);

		await user.click(await screen.findByRole("button", { name: "Pedir documento" }));
		const dialog = screen.getByRole("dialog", { name: "Pedir novo documento de identificação" });
		expect(within(dialog).getByText(/encarregado de educação de Diogo Mendes/)).toBeInTheDocument();
		expect(mockRequestCcRenewal).not.toHaveBeenCalled();

		await user.click(within(dialog).getByRole("button", { name: "Enviar email" }));

		expect(mockRequestCcRenewal).toHaveBeenCalledWith("ath-1");
		await waitFor(() => expect(mockFetchAthleteById).toHaveBeenCalledTimes(2));
	});

	it("offers to resend once the CC was already asked for", async () => {
		const user = userEvent.setup();
		mockFetchAthleteById.mockResolvedValue({
			...baseAthlete,
			ccStatus: "EXPIRED",
			ccRenewalRequestedAt: "2026-12-01T10:00:00Z",
		});
		render(<AthleteDetailPage />);

		await user.click(await screen.findByRole("button", { name: "Reenviar pedido de documento" }));
		expect(screen.getByText(/Já foi pedido a 01\/12\/2026/)).toBeInTheDocument();
	});

	it("does not offer the CC request while the CC is neither expired nor expiring", async () => {
		mockFetchAthleteById.mockResolvedValue({ ...baseAthlete, ccStatus: null });
		render(<AthleteDetailPage />);

		await screen.findAllByText("Diogo Mendes");
		expect(screen.queryByRole("button", { name: "Pedir documento" })).not.toBeInTheDocument();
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

	// ── Exame médico button ────────────────────────────────────────────────

	it("has no separate Exame médico or Modelo 2 button: both are in Download", async () => {
		render(<AthleteDetailPage />);
		await waitFor(() =>
			expect(screen.getAllByText("Diogo Mendes").length).toBeGreaterThanOrEqual(1),
		);
		expect(screen.queryByRole("button", { name: "Exame médico" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Modelo 2" })).toBeNull();
		expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
	});

	it("offers to leave only the season the Atletas page was showing", async () => {
		route.search = new URLSearchParams({ epoca: "2027/2028" });
		render(
			<ActiveSeasonContext.Provider
				value={{ status: "active", activeSeason: "2026/2027", refresh: vi.fn() }}
			>
				<AthleteDetailPage />
			</ActiveSeasonContext.Provider>,
		);

		expect(
			(await screen.findAllByRole("button", { name: /Cancelar inscrições em 2027\/2028/ })).length,
		).toBeGreaterThan(0);
		expect(screen.queryByRole("button", { name: "Arquivar" })).toBeNull();
		route.search = new URLSearchParams();
	});
});
