import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportIndicators } from "./ReportIndicators";

afterEach(cleanup);

const report = {
	attendance: { sessions: 12, attended: 9, percent: 75 },
	load: {
		acute: 690,
		chronicWeekly: 330,
		ratio: 2.0909,
		flag: "HIGH" as const,
		monotony: 1.45,
		strain: 1000.5,
		weeks: [],
	},
};

describe("ReportIndicators", () => {
	it("shows each indicator with what it means in plain words", () => {
		render(<ReportIndicators report={report} />);
		expect(screen.getByText("75%")).toBeInTheDocument();
		expect(screen.getByText("9 de 12 treinos")).toBeInTheDocument();
		expect(screen.getByText(/690\s*UA/)).toBeInTheDocument();
		expect(screen.getByText(/330\s*UA/)).toBeInTheDocument();
		expect(screen.getByText("2,09")).toBeInTheDocument();
		expect(screen.getByText("1,45")).toBeInTheDocument();
		expect(screen.getByText(/Acima de 1,5 é um salto grande/)).toBeInTheDocument();
		expect(screen.getByText(/Valores altos querem dizer dias todos iguais/)).toBeInTheDocument();
	});

	it("explains the flag: a big jump", () => {
		render(<ReportIndicators report={report} />);
		expect(screen.getByText("Carga alta")).toBeInTheDocument();
		expect(screen.getByText("Subiu muito: mais de 1,5 vezes o habitual")).toBeInTheDocument();
	});

	it("shows a dash for what cannot be worked out yet", () => {
		render(
			<ReportIndicators
				report={{
					attendance: { sessions: 0, attended: 0, percent: null },
					load: {
						acute: 0,
						chronicWeekly: 0,
						ratio: null,
						flag: "UNKNOWN",
						monotony: null,
						strain: null,
						weeks: [],
					},
				}}
			/>,
		);
		expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3);
		expect(
			screen.getByText("Ainda não há carga suficiente nas últimas semanas"),
		).toBeInTheDocument();
	});
});
