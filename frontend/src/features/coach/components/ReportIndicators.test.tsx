import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportIndicators } from "./ReportIndicators";

afterEach(cleanup);

const report = {
	attendance: { sessions: 12, attended: 9, percent: 75 },
	load: {
		weekLoad: 690,
		weekChangePercent: 8,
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
		expect(screen.getByText("+8%")).toBeInTheDocument();
		expect(screen.getByText("1,45")).toBeInTheDocument();
		expect(screen.getByText(/Valores altos querem dizer dias todos iguais/)).toBeInTheDocument();
	});

	it("raises no alarm: the numbers are there to talk about", () => {
		render(<ReportIndicators report={report} />);
		expect(screen.getByText(/Não preveem lesões/)).toBeInTheDocument();
		expect(screen.queryByText(/Carga alta|Rácio/)).toBeNull();
	});

	it("shows only attendance below the age of the load numbers", () => {
		render(<ReportIndicators report={{ ...report, load: null }} />);
		expect(screen.getByText("75%")).toBeInTheDocument();
		expect(screen.queryByText("Carga da semana")).toBeNull();
		expect(screen.queryByText("Monotonia")).toBeNull();
	});

	it("shows a dash for what cannot be worked out yet", () => {
		render(
			<ReportIndicators
				report={{
					attendance: { sessions: 0, attended: 0, percent: null },
					load: {
						weekLoad: 0,
						weekChangePercent: null,
						monotony: null,
						strain: null,
						weeks: [],
					},
				}}
			/>,
		);
		expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3);
	});
});
