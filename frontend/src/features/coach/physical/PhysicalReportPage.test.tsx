import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PhysicalReport } from "@/api/coachPhysical";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { PhysicalReportPage } from "./PhysicalReportPage";

const api = vi.hoisted(() => ({
	fetchPhysicalReport: vi.fn(),
	fetchInjuries: vi.fn(),
	fetchGrowth: vi.fn(async () => ({
		heights: [],
		weights: [],
	})),
	fetchEmd: vi.fn(async () => ({ applies: false })),
	fetchModelo2: vi.fn(async () => ({ applies: false })),
	moveInjuryStage: vi.fn(),
	addGateTest: vi.fn(),
	uploadClearance: vi.fn(),
	saveClearance: vi.fn(),
	startInjury: vi.fn(),
	updateInjury: vi.fn(),
	deleteInjury: vi.fn(),
}));
vi.mock("@/api/coachPhysical", () => ({
	...api,
	EMD_STATUSES: ["TODO", "UNSIGNED", "DONE"],
	MODELO2_STATUSES: ["PENDING", "DELIVERED"],
}));

const report = (over: Partial<PhysicalReport> = {}): PhysicalReport => ({
	athleteId: "a1",
	name: "Ana Reis",
	allSeasons: true,
	canEdit: true,
	attendance: { sessions: 12, attended: 9, percent: 75 },
	load: {
		weekLoad: 690,
		weekChangePercent: null,
		weeks: [{ weekStart: "2026-10-05", load: 690 }],
	},
	sessions: [
		{ date: "2026-10-06", kind: "TRAINING", rpe: 5, minutes: 90, load: 450, hooper: null },
	],
	metrics: [],
	injuries: [],
	...over,
});

function Where() {
	const location = useLocation();
	return <p>Em {location.pathname + location.search}</p>;
}

function show(base: "/treinador" | "/admin" = "/treinador", from?: string) {
	const page = "/atletas/a1/fisico";
	render(
		<MemoryRouter initialEntries={from ? [from, page] : [page]} initialIndex={from ? 1 : 0}>
			<PanelBaseProvider base={base}>
				<Routes>
					<Route path="/atletas/:id/fisico" element={<PhysicalReportPage />} />
					<Route path="*" element={<Where />} />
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
	});

	it("goes back where the coach came from, the squad with the player's dialog open", async () => {
		show("/treinador", "/equipas/t1/plantel?atleta=a1");
		await userEvent.click(await screen.findByRole("button", { name: /Voltar/ }));
		expect(screen.getByText("Em /equipas/t1/plantel?atleta=a1")).toBeInTheDocument();
	});

	it("goes to the athlete's record when opened on its own", async () => {
		show();
		await userEvent.click(await screen.findByRole("button", { name: /Voltar/ }));
		expect(screen.getByText("Em /treinador/atletas/a1")).toBeInTheDocument();
	});

	it("says only some seasons are shown to a coach of a past season, without injuries", async () => {
		api.fetchPhysicalReport.mockResolvedValue(report({ allSeasons: false, canEdit: false }));
		show();
		expect(
			await screen.findByText(/Vê apenas as épocas em que o atleta esteve nas suas equipas/),
		).toBeInTheDocument();
		expect(api.fetchInjuries).not.toHaveBeenCalled();
		expect(screen.queryByText("Lesões")).not.toBeInTheDocument();
	});

	it("shows another coach's athlete in full, but offers no way to add an injury", async () => {
		api.fetchPhysicalReport.mockResolvedValue(report({ canEdit: false }));
		show();
		expect(await screen.findByText("Sem lesões registadas.")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Registar lesão" })).not.toBeInTheDocument();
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
		await userEvent.click(screen.getByRole("button", { name: /Voltar/ }));
		expect(screen.getByText("Em /admin/atletas/a1")).toBeInTheDocument();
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
