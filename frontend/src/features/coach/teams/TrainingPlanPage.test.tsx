import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExerciseContent } from "@/api/coachLibrary";
import type { UtPlan } from "@/api/coachPlans";
import { TeamProvider } from "./TeamContext";
import { TrainingPlanPage } from "./TrainingPlanPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));
vi.mock("@/api/coachPhysical", async (original) => ({
	...(await original<typeof import("@/api/coachPhysical")>()),
	fetchPhysicalOverview: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const plans = vi.hoisted(() => ({
	fetchPlan: vi.fn(),
	savePlan: vi.fn(),
	deletePlan: vi.fn(),
	fetchTemplates: vi.fn(),
	fetchTemplate: vi.fn(),
	createTemplate: vi.fn(),
	deleteTemplate: vi.fn(),
	fetchPlanSourceTeams: vi.fn(),
	fetchPlannedTrainings: vi.fn(),
	fetchPlanBase: vi.fn(),
}));
const library = vi.hoisted(() => ({
	fetchExercises: vi.fn(),
	fetchExercise: vi.fn(),
	createExercise: vi.fn(),
	updateExercise: vi.fn(),
	uploadDiagram: vi.fn(),
	UT_PARTS: ["INITIAL", "MAIN", "FINAL"],
}));
const calendar = vi.hoisted(() => ({ useTeamCalendar: vi.fn() }));
const calApi = vi.hoisted(() => ({ updateEvent: vi.fn(), deleteEvent: vi.fn() }));
vi.mock("@/api/coachCalendar", async (original) => ({
	...(await original<typeof import("@/api/coachCalendar")>()),
	...calApi,
}));
vi.mock("@/api/coachPlans", () => plans);
vi.mock("@/api/coachLibrary", async (original) => ({
	...(await original<typeof import("@/api/coachLibrary")>()),
	...library,
}));
vi.mock("../hooks/useTeamCalendar", () => calendar);
const pdf = vi.hoisted(() => ({ downloadPdf: vi.fn(), sessionSheet: vi.fn() }));
vi.mock("../print/a4Output", () => ({ downloadPdf: pdf.downloadPdf, printPdf: vi.fn() }));
vi.mock("../print/a4Assets", () => ({ a4Assets: async () => ({}) }));
vi.mock("../print/pdfSheet", () => ({
	pdfSheet: async () => ({ blob: () => new Blob(["pdf"]) }),
}));
vi.mock("../print/sessionSheet", () => ({ sessionSheet: pdf.sessionSheet }));
vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({ profile: { id: "c1" } }),
}));

const content = (over: Partial<ExerciseContent> = {}): ExerciseContent => ({
	name: "Rondo",
	part: "INITIAL",
	form: null,
	space: null,
	players: 6,
	constraints: null,
	objectives: null,
	description: "Como se joga",
	durationSeconds: 600,
	repetitions: 2,
	restSeconds: null,
	diagramDocumentId: null,
	diagramUrl: null,
	...over,
});

const plan = (over: Partial<UtPlan> = {}): UtPlan => ({
	exists: true,
	version: 1,
	objectives: "Pressão",
	material: null,
	observations: null,
	exercises: [{ sourceExerciseId: "e1", sourceVersion: 2, content: content() }],
	updatedByName: "Rita",
	updatedAt: "2026-10-16T10:00:00Z",
	...over,
});

const event = {
	id: "ev1",
	type: "TRAINING",
	title: null,
	startsAt: "2026-10-13T17:00:00Z",
	endsAt: "2026-10-13T18:30:00Z",
	location: "Pavilhão",
	notes: null,
	version: 0,
	utNumber: 12,
};

function show() {
	render(
		<MemoryRouter initialEntries={["/treinador/equipas/t1/treinos/ev1"]}>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
			>
				<Routes>
					<Route
						path="/treinador/equipas/:teamId/treinos/:eventId"
						element={<TrainingPlanPage />}
					/>
					<Route path="*" element={<p>Fora do plano</p>} />
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const group of [plans, library, calendar]) {
		for (const fn of Object.values(group))
			if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
	}
	calendar.useTeamCalendar.mockReturnValue({
		calendar: { events: [event] },
		loading: false,
		error: null,
		reload: vi.fn(),
	});
	plans.fetchPlan.mockResolvedValue(plan());
	plans.fetchTemplates.mockResolvedValue([]);
	plans.fetchPlanSourceTeams.mockResolvedValue([]);
	library.fetchExercises.mockResolvedValue([]);
});
afterEach(cleanup);

describe("TrainingPlanPage", () => {
	it("shows the plan with its exercises, the session and how much of it is planned", async () => {
		show();
		expect(
			await screen.findByRole("heading", { level: 2, name: /Plano de treino · UT 12/ }),
		).toBeInTheDocument();
		expect(screen.getByLabelText("Objetivos")).toHaveValue("Pressão");
		expect(screen.getByRole("button", { name: "Editar: Rondo" })).toBeInTheDocument();
		expect(screen.getByText("20 min planeados de 90 min de treino")).toBeInTheDocument();
		expect(screen.getByText("Faltam 70 min para preencher o treino.")).toBeInTheDocument();
	});

	it("changes the UT's day and time from its date line, as a training only", async () => {
		calApi.updateEvent.mockReset().mockResolvedValue({});
		show();
		await userEvent.click(await screen.findByRole("button", { name: /Alterar dia e hora/ }));
		const dialog = await screen.findByRole("dialog");
		// Only trainings are on offer, so there is no kind to choose.
		expect(within(dialog).queryByLabelText(/Tipo/)).toBeNull();
		const startField = within(dialog).getByLabelText(/^Início/);
		await userEvent.clear(startField);
		await userEvent.type(startField, "19:00");
		const endField = within(dialog).getByLabelText(/^Fim/);
		await userEvent.clear(endField);
		await userEvent.type(endField, "20:30");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(calApi.updateEvent).toHaveBeenCalled());
		const [teamId, id, input] = calApi.updateEvent.mock.calls[0] ?? [];
		expect([teamId, id, input.type, input.version, input.startsAt, input.endsAt]).toEqual([
			"t1",
			"ev1",
			"TRAINING",
			0,
			"2026-10-13T18:00:00.000Z",
			"2026-10-13T19:30:00.000Z",
		]);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("cancels the training from its date line, after confirming, and leaves its page", async () => {
		calApi.deleteEvent.mockReset().mockResolvedValue(undefined);
		show();
		await userEvent.click(await screen.findByRole("button", { name: /Alterar dia e hora/ }));
		await userEvent.click(await screen.findByRole("button", { name: "Desmarcar evento" }));
		const confirm = await screen.findByRole("dialog", { name: "Desmarcar este evento?" });
		expect(within(confirm).getByText(/treinos seguintes são renumerados/)).toBeInTheDocument();
		await userEvent.click(within(confirm).getByRole("button", { name: "Desmarcar evento" }));
		await waitFor(() => expect(calApi.deleteEvent).toHaveBeenCalledWith("t1", "ev1", "ONE"));
		expect(await screen.findByText("Fora do plano")).toBeInTheDocument();
	});

	it("downloads the session sheet straight away, diagrams included, with no dialog", async () => {
		calendar.useTeamCalendar.mockReturnValue({
			calendar: {
				events: [event],
				settings: { trainingStart: "2026-09-01", trainingEnd: "2027-07-31" },
			},
			loading: false,
			error: null,
			reload: vi.fn(),
		});
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Descarregar" }));
		await waitFor(() => expect(pdf.downloadPdf).toHaveBeenCalled());
		expect(pdf.downloadPdf.mock.calls[0]?.[1]).toBe("ut-12.pdf");
		expect(pdf.sessionSheet.mock.calls[0]?.[2]).toEqual({ diagrams: true });
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("shows why the server refused the new time, keeping the dialog open", async () => {
		calApi.updateEvent
			.mockReset()
			.mockRejectedValue(
				new Error("Já há um treino a essa hora (UT 11, 18:00–19:30). Escolha outra hora."),
			);
		show();
		await userEvent.click(await screen.findByRole("button", { name: /Alterar dia e hora/ }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		expect(await within(dialog).findByText(/Já há um treino a essa hora/)).toBeInTheDocument();
	});

	it("says what to do in a part without exercises, in each lane", async () => {
		show();
		await screen.findByRole("heading", { level: 2, name: /Plano de treino/ });
		// Three parts, each with the field players' and the goalkeepers' lane; one has the rondo.
		expect(screen.getAllByText("Sem exercícios nesta parte.")).toHaveLength(5);
		expect(screen.getAllByRole("region", { name: "Guarda-redes" })).toHaveLength(3);
	});

	it("puts the goalkeepers in with the field players when the switch is off, and saves it", async () => {
		plans.savePlan.mockResolvedValue(plan({ version: 2, splitGoalkeepers: false }));
		show();
		const toggle = await screen.findByRole("switch", { name: "Separar guarda-redes" });
		expect(toggle).toBeChecked();
		await userEvent.click(toggle);
		expect(screen.queryAllByRole("region", { name: "Guarda-redes" })).toHaveLength(0);
		await userEvent.click(screen.getByRole("button", { name: "Guardar plano" }));
		await waitFor(() =>
			expect(plans.savePlan).toHaveBeenCalledWith(
				"t1",
				"ev1",
				expect.objectContaining({ splitGoalkeepers: false }),
			),
		);
	});

	it("saves the edited plan with the version it loaded", async () => {
		plans.savePlan.mockResolvedValue(plan({ version: 2, objectives: "Pressão alta" }));
		show();
		const objectives = await screen.findByLabelText("Objetivos");
		const save = screen.getByRole("button", { name: "Guardar plano" });
		expect(save).toBeDisabled();
		await userEvent.type(objectives, " alta");
		expect(screen.getByText("Tem alterações por guardar")).toBeInTheDocument();
		await userEvent.click(save);
		await waitFor(() =>
			expect(plans.savePlan).toHaveBeenCalledWith(
				"t1",
				"ev1",
				expect.objectContaining({ version: 1, objectives: "Pressão alta" }),
			),
		);
		expect(await screen.findByText("Plano guardado")).toBeInTheDocument();
	});

	it("shows the server's reason when someone else saved first", async () => {
		plans.savePlan.mockRejectedValue(new Error("Este plano foi alterado entretanto."));
		show();
		await userEvent.type(await screen.findByLabelText("Objetivos"), "x");
		await userEvent.click(screen.getByRole("button", { name: "Guardar plano" }));
		expect(await screen.findByText("Este plano foi alterado entretanto.")).toBeInTheDocument();
	});

	it("adds an exercise from the library as a copy that remembers its source", async () => {
		library.fetchExercises.mockResolvedValue([
			{
				id: "e9",
				name: "Jogo 5x5",
				part: "MAIN",
				players: 10,
				durationSeconds: 900,
				objectives: null,
				diagramUrl: null,
				authorName: "Rui",
				authorId: "c2",
				updatedAt: "2026-10-16T10:00:00Z",
			},
		]);
		library.fetchExercise.mockResolvedValue({
			...content({ name: "Jogo 5x5", part: "MAIN", durationSeconds: 900, repetitions: 3 }),
			id: "e9",
			currentVersion: 4,
		});
		plans.savePlan.mockResolvedValue(plan());
		show();
		await screen.findByRole("heading", { level: 2, name: /Plano de treino/ });
		await userEvent.click(
			screen.getAllByRole("button", { name: "Da biblioteca" })[0] as HTMLElement,
		);
		await userEvent.click(
			await screen.findByRole("button", { name: "Adicionar ao plano: Jogo 5x5" }),
		);
		// The part and the load are said here, before it goes into the training.
		await screen.findByText("Adicionar ao treino");
		await userEvent.click(screen.getByRole("button", { name: "Guardar exercício" }));
		expect(await screen.findByRole("button", { name: "Editar: Jogo 5x5" })).toBeInTheDocument();
		expect(screen.getAllByText("Biblioteca").length).toBeGreaterThan(0);
		await userEvent.click(screen.getByRole("button", { name: "Guardar plano" }));
		await waitFor(() => expect(plans.savePlan).toHaveBeenCalled());
		const sent = plans.savePlan.mock.calls[0]?.[2];
		expect(sent.exercises.map((e: { sourceExerciseId: string }) => e.sourceExerciseId)).toEqual([
			"e1",
			"e9",
		]);
	});

	it("starts from a template, replacing what is there", async () => {
		plans.fetchTemplates.mockResolvedValue([
			{
				id: "t1",
				name: "Finalização",
				exerciseCount: 1,
				totalMinutes: 30,
				authorName: "Rui",
				authorId: "c2",
			},
		]);
		plans.fetchTemplate.mockResolvedValue({
			id: "t1",
			name: "Finalização",
			objectives: "Rematar",
			material: "Bolas",
			authorName: "Rui",
			authorId: "c2",
			exercises: [
				{ sourceExerciseId: null, sourceVersion: null, content: content({ name: "Remates" }) },
			],
		});
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Usar como base" }));
		await userEvent.click(await screen.findByRole("radio", { name: "Modelos" }));
		await userEvent.click(await screen.findByRole("button", { name: "Usar: Finalização" }));
		expect(await screen.findByRole("button", { name: "Editar: Remates" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Editar: Rondo" })).not.toBeInTheDocument();
		expect(screen.getByLabelText("Objetivos")).toHaveValue("Rematar");
	});

	it("starts from another training, keeping its own observations", async () => {
		plans.fetchPlan.mockResolvedValue(plan({ observations: "Levar coletes" }));
		plans.fetchPlanSourceTeams.mockResolvedValue([
			{
				teamId: "t1",
				teamName: "Iniciados A",
				level: "Iniciados",
				season: "2026/2027",
				coaches: [],
			},
		]);
		plans.fetchPlannedTrainings.mockResolvedValue([
			{
				eventId: "ev0",
				startsAt: "2026-10-06T17:00:00Z",
				utNumber: 10,
				objectives: ["Rematar"],
				exerciseCount: 1,
				totalMinutes: 20,
			},
		]);
		plans.fetchPlanBase.mockResolvedValue({
			objectives: "Rematar",
			material: null,
			goals: [],
			exercises: [
				{ sourceExerciseId: null, sourceVersion: null, content: content({ name: "Remates" }) },
			],
		});
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Usar como base" }));
		await userEvent.click(await screen.findByRole("button", { name: /^Usar: UT 10/ }));
		expect(await screen.findByRole("button", { name: "Editar: Remates" })).toBeInTheDocument();
		expect(plans.fetchPlanBase).toHaveBeenCalledWith("t1", "t1", "ev0");
		expect(screen.queryByRole("button", { name: "Editar: Rondo" })).not.toBeInTheDocument();
		expect(screen.getByLabelText("Observações e avaliação")).toHaveValue("Levar coletes");
		expect(plans.savePlan).not.toHaveBeenCalled();
	});

	it("saves the plan as a template under a name", async () => {
		plans.createTemplate.mockResolvedValue({});
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Guardar como modelo" }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.type(within(dialog).getByLabelText(/Nome do modelo/), "Pressão alta");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar modelo" }));
		await waitFor(() =>
			expect(plans.createTemplate).toHaveBeenCalledWith(
				expect.objectContaining({ name: "Pressão alta", objectives: "Pressão" }),
			),
		);
	});

	it("deletes the plan after confirming", async () => {
		plans.deletePlan.mockResolvedValue(undefined);
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Eliminar plano" }));
		const confirm = screen.getAllByRole("button", { name: "Eliminar plano" }).at(-1) as HTMLElement;
		await userEvent.click(confirm);
		await waitFor(() => expect(plans.deletePlan).toHaveBeenCalledWith("t1", "ev1"));
		await waitFor(() =>
			expect(screen.queryByRole("button", { name: "Editar: Rondo" })).not.toBeInTheDocument(),
		);
	});

	it("tells the coach when the session is not a training", async () => {
		calendar.useTeamCalendar.mockReturnValue({
			calendar: { events: [{ ...event, type: "GAME" }] },
			loading: false,
			error: null,
		});
		show();
		expect(await screen.findByText("Só as sessões de treino têm plano.")).toBeInTheDocument();
	});

	it("shows why the plan could not load", async () => {
		plans.fetchPlan.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
