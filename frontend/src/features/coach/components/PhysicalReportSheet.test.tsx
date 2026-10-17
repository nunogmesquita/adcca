import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PhysicalReport } from "@/api/coachPhysical";
import { PhysicalReportSheet } from "./PhysicalReportSheet";

afterEach(cleanup);

const report: PhysicalReport = {
	athleteId: "a1",
	name: "Ana Reis",
	consent: true,
	allSeasons: true,
	attendance: { sessions: 12, attended: 9, percent: 75 },
	load: {
		acute: 690,
		chronicWeekly: 330,
		ratio: 2.09,
		flag: "HIGH",
		monotony: 1.4,
		strain: 966,
		weeks: [
			{ weekStart: "2026-09-28", load: 300 },
			{ weekStart: "2026-10-05", load: 690 },
		],
	},
	sessions: [],
	metrics: [
		{
			metricId: "m1",
			name: "Salto vertical (CMJ)",
			unit: "cm",
			higherIsBetter: true,
			points: [
				{ date: "2026-09-01", value: 28.5 },
				{ date: "2026-10-01", value: 31 },
			],
		},
	],
	injuries: [
		{
			id: "i1",
			startedOn: "2026-02-01",
			endedOn: "2026-03-01",
			description: "Contratura",
			expectedReturn: null,
			notes: null,
			open: false,
		},
	],
};

describe("PhysicalReportSheet", () => {
	it("prints the name, the indicators with their meaning, the weeks, the tests and the injuries", () => {
		render(<PhysicalReportSheet report={report} issuedOn="2026-10-17" />);
		expect(screen.getByText("Relatório físico")).toBeInTheDocument();
		expect(screen.getByText("Ana Reis")).toBeInTheDocument();
		expect(screen.getByText("Emitido a 17/10/2026")).toBeInTheDocument();
		expect(screen.getByText("Subiu muito: mais de 1,5 vezes o habitual")).toBeInTheDocument();
		expect(screen.getByText("75%")).toBeInTheDocument();
		expect(screen.getByText(/Acima de 1,5 é um salto grande/)).toBeInTheDocument();
		expect(screen.getByText("28/09")).toBeInTheDocument();
		expect(screen.getByText("Salto vertical (CMJ) (cm)")).toBeInTheDocument();
		expect(screen.getByText(/01\/09: 28,5/)).toBeInTheDocument();
		expect(screen.getByText("Contratura")).toBeInTheDocument();
	});

	it("leaves out the sections that have nothing", () => {
		render(
			<PhysicalReportSheet
				report={{ ...report, metrics: [], injuries: [], load: null, attendance: null }}
				issuedOn="2026-10-17"
			/>,
		);
		expect(screen.queryByText("Testes físicos")).not.toBeInTheDocument();
		expect(screen.queryByText("Lesões")).not.toBeInTheDocument();
		expect(screen.queryByText("Carga semanal (UA)")).not.toBeInTheDocument();
	});
});
