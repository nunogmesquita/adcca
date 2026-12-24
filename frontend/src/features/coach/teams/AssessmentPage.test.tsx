import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssessmentPage } from "./AssessmentPage";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({
	fetchMetrics: vi.fn(),
	fetchPhysicalOverview: vi.fn(),
	fetchAssessment: vi.fn(),
	fetchAssessments: vi.fn(async () => []),
	createAssessment: vi.fn(),
	updateAssessment: vi.fn(),
	deleteAssessment: vi.fn(),
	createMetric: vi.fn(),
	updateMetric: vi.fn(),
}));
vi.mock("@/api/coachPhysical", () => api);

const metrics = [
	{
		id: "m1",
		code: "CMJ",
		name: "Salto vertical (CMJ)",
		unit: "cm",
		higherIsBetter: true,
		builtin: true,
	},
	{
		id: "m2",
		code: "SPRINT_10",
		name: "Sprint 10 m",
		unit: "s",
		higherIsBetter: false,
		builtin: true,
	},
];
const overview = [
	{
		athleteId: "a1",
		name: "Ana Reis",
		jerseyNumber: 7,
		birthDate: "2012-03-04",
		injury: null,
		weekLoad: 1840,
		weekChangePercent: 8,
	},
	{
		athleteId: "a2",
		name: "Rui Faria",
		jerseyNumber: 9,
		birthDate: "2011-11-20",
		injury: null,
		weekLoad: null,
		weekChangePercent: null,
	},
];

function show(assessmentId = "nova") {
	render(
		<MemoryRouter initialEntries={[`/treinador/equipas/t1/fisico/avaliacoes/${assessmentId}`]}>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
			>
				<Routes>
					<Route
						path="/treinador/equipas/:teamId/fisico/avaliacoes/:assessmentId"
						element={<AssessmentPage />}
					/>
					<Route path="/treinador/equipas/:teamId/plantel" element={<p>Lista do físico</p>} />
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
	api.fetchMetrics.mockResolvedValue(metrics);
	api.fetchPhysicalOverview.mockResolvedValue(overview);
});
afterEach(cleanup);

describe("AssessmentPage", () => {
	it("starts a session with no tests chosen", async () => {
		show();
		expect(await screen.findByText("Escolha os testes que vai registar.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("checkbox", { name: "Salto vertical (CMJ)" }));
		expect(screen.getByRole("rowheader", { name: /Ana Reis/ })).toBeInTheDocument();
		expect(screen.getByRole("rowheader", { name: /Rui Faria/ })).toBeInTheDocument();
	});

	it("saves the results typed, with a comma or a point for decimals", async () => {
		api.createAssessment.mockResolvedValue({
			id: "s9",
			assessedOn: "2026-10-10",
			title: "Início",
			version: 0,
			values: [{ athleteId: "a1", metricId: "m1", value: 31.5 }],
		});
		show();
		await screen.findByText("Escolha os testes que vai registar.");
		await userEvent.type(screen.getByLabelText(/Título/), "Início");
		await userEvent.click(screen.getByRole("checkbox", { name: "Salto vertical (CMJ)" }));
		await userEvent.type(screen.getByLabelText("Salto vertical (CMJ): Ana Reis"), "31,5");
		await userEvent.click(screen.getByRole("button", { name: "Guardar avaliação" }));
		await waitFor(() =>
			expect(api.createAssessment).toHaveBeenCalledWith(
				"t1",
				expect.objectContaining({
					title: "Início",
					values: [{ athleteId: "a1", metricId: "m1", value: 31.5 }],
				}),
			),
		);
	});

	it("asks only for the hour, keeping what an older session said of how it was run", async () => {
		const old = {
			id: "s1",
			assessedOn: "2026-10-10",
			title: null,
			version: 3,
			values: [],
			protocol: { device: "My Jump", timeOfDay: "18:30" },
		};
		api.fetchAssessment.mockResolvedValue(old);
		api.updateAssessment.mockResolvedValue({ ...old, version: 4 });
		show("s1");
		const hour = await screen.findByLabelText("Hora");
		expect(hour).toHaveValue("18:30");
		expect(screen.queryByText("Protocolo")).toBeNull();
		fireEvent.change(hour, { target: { value: "19:00" } });
		await userEvent.click(screen.getByRole("button", { name: "Guardar avaliação" }));
		await waitFor(() =>
			expect(api.updateAssessment).toHaveBeenCalledWith(
				"t1",
				"s1",
				expect.objectContaining({ protocol: { device: "My Jump", timeOfDay: "19:00" } }),
			),
		);
	});

	it("will not save something that is not a number", async () => {
		show();
		await screen.findByText("Escolha os testes que vai registar.");
		await userEvent.click(screen.getByRole("checkbox", { name: "Sprint 10 m" }));
		await userEvent.type(screen.getByLabelText("Sprint 10 m: Ana Reis"), "abc");
		await userEvent.click(screen.getByRole("button", { name: "Guardar avaliação" }));
		expect(await screen.findByText("Há valores que não são números.")).toBeInTheDocument();
		expect(api.createAssessment).not.toHaveBeenCalled();
	});

	it("opens a saved session with its results and saves changes against the version it loaded", async () => {
		api.fetchAssessment.mockResolvedValue({
			id: "s1",
			assessedOn: "2026-10-10",
			title: "Início de época",
			version: 3,
			values: [{ athleteId: "a1", metricId: "m1", value: 30 }],
		});
		api.updateAssessment.mockResolvedValue({
			id: "s1",
			assessedOn: "2026-10-10",
			title: "Início de época",
			version: 4,
			values: [{ athleteId: "a1", metricId: "m1", value: 32 }],
		});
		show("s1");
		const cell = await screen.findByLabelText("Salto vertical (CMJ): Ana Reis");
		expect(cell).toHaveValue("30");
		await userEvent.clear(cell);
		await userEvent.type(cell, "32");
		await userEvent.click(screen.getByRole("button", { name: "Guardar avaliação" }));
		await waitFor(() =>
			expect(api.updateAssessment).toHaveBeenCalledWith(
				"t1",
				"s1",
				expect.objectContaining({
					version: 3,
					values: [{ athleteId: "a1", metricId: "m1", value: 32 }],
				}),
			),
		);
		expect(await screen.findByText("Avaliação guardada")).toBeInTheDocument();
	});

	it("shows the server's reason when someone else saved first", async () => {
		api.fetchAssessment.mockResolvedValue({
			id: "s1",
			assessedOn: "2026-10-10",
			title: null,
			version: 0,
			values: [{ athleteId: "a1", metricId: "m1", value: 30 }],
		});
		api.updateAssessment.mockRejectedValue(new Error("Esta avaliação foi alterada entretanto."));
		show("s1");
		await userEvent.type(await screen.findByLabelText("Salto vertical (CMJ): Ana Reis"), "1");
		await userEvent.click(screen.getByRole("button", { name: "Guardar avaliação" }));
		expect(await screen.findByText("Esta avaliação foi alterada entretanto.")).toBeInTheDocument();
	});

	it("adds a test to the club's list and selects it", async () => {
		api.createMetric.mockResolvedValue({
			id: "m9",
			code: "CUSTOM_FLEXOES",
			name: "Flexões",
			unit: "rep",
			higherIsBetter: true,
			builtin: false,
		});
		show();
		await screen.findByText("Escolha os testes que vai registar.");
		await userEvent.click(screen.getByRole("button", { name: "Novo teste" }));
		const dialog = await screen.findByRole("dialog");
		await userEvent.type(within(dialog).getByLabelText(/Nome/), "Flexões");
		await userEvent.click(within(dialog).getByRole("button", { name: "Criar teste" }));
		await waitFor(() => expect(api.createMetric).toHaveBeenCalled());
		expect(await screen.findByLabelText("Flexões: Ana Reis")).toBeInTheDocument();
	});

	it("deletes a session after confirming and goes back to the list", async () => {
		api.fetchAssessment.mockResolvedValue({
			id: "s1",
			assessedOn: "2026-10-10",
			title: null,
			version: 0,
			values: [],
		});
		api.deleteAssessment.mockResolvedValue(undefined);
		show("s1");
		await userEvent.click(await screen.findByRole("button", { name: "Eliminar avaliação" }));
		const confirm = screen
			.getAllByRole("button", { name: "Eliminar avaliação" })
			.at(-1) as HTMLElement;
		await userEvent.click(confirm);
		await waitFor(() => expect(api.deleteAssessment).toHaveBeenCalledWith("t1", "s1"));
		expect(await screen.findByText("Lista do físico")).toBeInTheDocument();
	});

	it("shows why it could not load", async () => {
		api.fetchMetrics.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
