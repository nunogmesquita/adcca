import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PhysicalReport } from "@/api/coachPhysical";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { PhysicalReportPage } from "./PhysicalReportPage";

const api = vi.hoisted(() => ({
	fetchPhysicalReport: vi.fn(),
	fetchInjuries: vi.fn(),
	fetchGrowth: vi.fn(async () => ({ consent: false })),
	fetchEmd: vi.fn(async () => ({ applies: false })),
	moveInjuryStage: vi.fn(),
	addGateTest: vi.fn(),
	uploadClearance: vi.fn(),
	saveClearance: vi.fn(),
	startInjury: vi.fn(),
	updateInjury: vi.fn(),
	deleteInjury: vi.fn(),
}));
vi.mock("@/api/coachPhysical", () => api);

const report = (over: Partial<PhysicalReport> = {}): PhysicalReport => ({
	athleteId: "a1",
	name: "Ana Reis",
	consent: true,
	allSeasons: true,
	attendance: { sessions: 12, attended: 9, percent: 75 },
	load: {
		weekLoad: 690,
		weekChangePercent: null,
		monotony: 1.4,
		strain: 966,
		weeks: [{ weekStart: "2026-10-05", load: 690 }],
	},
	sessions: [
		{ date: "2026-10-06", kind: "TRAINING", rpe: 5, minutes: 90, load: 450, hooper: null },
	],
	metrics: [],
	injuries: [],
	...over,
});

function show(base: "/treinador" | "/admin" = "/treinador") {
	render(
		<MemoryRouter initialEntries={["/atletas/a1/fisico"]}>
			<PanelBaseProvider base={base}>
				<Routes>
					<Route path="/atletas/:id/fisico" element={<PhysicalReportPage />} />
				</Routes>
			</PanelBaseProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
	api.fetchPhysicalReport.mockResolvedValue(report());
	api.fetchInjuries.mockResolvedValue([]);
});
afterEach(cleanup);

describe("PhysicalReportPage", () => {
	it("shows the athlete's indicators, charts and injury log", async () => {
		show();
		expect(await screen.findByRole("heading", { level: 1, name: "Ana Reis" })).toBeInTheDocument();
		// The print sheet repeats the indicators on paper, so each shows twice.
		expect(screen.getAllByText("75%")).toHaveLength(2);
		expect(screen.getAllByText("Carga da semana").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Carga semanal (UA)").length).toBeGreaterThan(0);
		expect(screen.getByText("Sem lesões registadas.")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Voltar/ })).toHaveAttribute(
			"href",
			"/treinador/atletas/a1",
		);
	});

	it("is locked without the guardian's authorization, but still shows the injuries", async () => {
		api.fetchPhysicalReport.mockResolvedValue(
			report({ consent: false, attendance: null, load: null, sessions: [] }),
		);
		api.fetchInjuries.mockResolvedValue([
			{
				id: "i1",
				startedOn: "2026-10-10",
				endedOn: null,
				description: "Entorse",
				expectedReturn: null,
				notes: null,
				open: true,
			},
		]);
		show();
		expect(
			await screen.findByText(/Sem autorização do encarregado de educação/),
		).toBeInTheDocument();
		expect(screen.queryByText("Presenças")).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Imprimir" })).not.toBeInTheDocument();
		expect(screen.getByText("Entorse")).toBeInTheDocument();
	});

	it("says only some seasons are shown to a coach of a past season, without injuries", async () => {
		api.fetchPhysicalReport.mockResolvedValue(report({ allSeasons: false }));
		show();
		expect(
			await screen.findByText(/Vê apenas as épocas em que o atleta esteve nas suas equipas/),
		).toBeInTheDocument();
		expect(api.fetchInjuries).not.toHaveBeenCalled();
		expect(screen.queryByText("Lesões")).not.toBeInTheDocument();
	});

	it("lets a coach of the current squad register an injury and shows it", async () => {
		api.startInjury.mockResolvedValue({});
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Registar lesão" }));
		await userEvent.type(await screen.findByLabelText("O que aconteceu"), "Joelho");
		await userEvent.click(screen.getByRole("button", { name: "Guardar lesão" }));
		await waitFor(() =>
			expect(api.startInjury).toHaveBeenCalledWith(
				"a1",
				expect.objectContaining({ description: "Joelho" }),
			),
		);
		await waitFor(() => expect(api.fetchPhysicalReport).toHaveBeenCalledTimes(2));
	});

	it("only lets the admin read", async () => {
		show("/admin");
		await screen.findByRole("heading", { level: 1, name: "Ana Reis" });
		expect(screen.queryByRole("button", { name: "Registar lesão" })).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Voltar/ })).toHaveAttribute(
			"href",
			"/admin/atletas/a1",
		);
	});

	it("shows why the report could not load", async () => {
		api.fetchPhysicalReport.mockRejectedValue(
			new Error("Não tem acesso ao histórico deste atleta."),
		);
		show();
		expect(
			await screen.findByText("Não tem acesso ao histórico deste atleta."),
		).toBeInTheDocument();
	});
});
