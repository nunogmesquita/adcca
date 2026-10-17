import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportCharts } from "./ReportCharts";

afterEach(cleanup);

const session = (date: string, rpe: number | null, hooper: number | null) => ({
	date,
	kind: "TRAINING" as const,
	rpe,
	minutes: 90,
	load: rpe == null ? null : rpe * 90,
	hooper,
});

describe("ReportCharts", () => {
	it("titles the weekly load and effort charts, and one per test", () => {
		render(
			<ReportCharts
				report={{
					load: {
						acute: 0,
						chronicWeekly: 0,
						ratio: null,
						flag: "UNKNOWN",
						monotony: null,
						strain: null,
						weeks: [{ weekStart: "2026-10-05", load: 450 }],
					},
					sessions: [session("2026-10-06", 5, 12)],
					metrics: [
						{
							metricId: "m1",
							name: "Salto vertical (CMJ)",
							unit: "cm",
							higherIsBetter: true,
							points: [{ date: "2026-10-01", value: 30 }],
						},
					],
				}}
			/>,
		);
		expect(screen.getByText("Carga semanal (UA)")).toBeInTheDocument();
		expect(screen.getByText("Esforço percebido (0 a 10)")).toBeInTheDocument();
		expect(screen.getByText("Índice de Hooper (4 a 28)")).toBeInTheDocument();
		expect(screen.getByText("Salto vertical (CMJ) (cm)")).toBeInTheDocument();
		expect(screen.getByText("Testes físicos")).toBeInTheDocument();
	});

	it("leaves out the wellness chart and the tests when there are none", () => {
		render(
			<ReportCharts
				report={{ load: null, sessions: [session("2026-10-06", 5, null)], metrics: [] }}
			/>,
		);
		expect(screen.queryByText("Índice de Hooper (4 a 28)")).not.toBeInTheDocument();
		expect(screen.queryByText("Testes físicos")).not.toBeInTheDocument();
	});

	it("says there is no data when there is no load at all", () => {
		render(
			<ReportCharts
				report={{
					load: {
						acute: 0,
						chronicWeekly: 0,
						ratio: null,
						flag: "UNKNOWN",
						monotony: null,
						strain: null,
						weeks: [{ weekStart: "2026-10-05", load: 0 }],
					},
					sessions: [],
					metrics: [],
				}}
			/>,
		);
		expect(screen.getAllByText("Sem dados disponíveis").length).toBe(2);
	});
});
