import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LineChartCard } from "./LineChartCard";

afterEach(() => {
	cleanup();
});

describe("LineChartCard", () => {
	it("should render title with data", () => {
		const data = [
			{ label: "Jan", value: 100 },
			{ label: "Feb", value: 200 },
		];
		render(<LineChartCard title="Revenue" data={data} />);
		expect(screen.getByText("Revenue")).toBeInTheDocument();
	});

	it("takes its own number formats, for series that are not money", () => {
		render(
			<LineChartCard
				title="Carga"
				data={[{ label: "S1", value: 420 }]}
				formatValue={(v) => `${v} UA`}
				formatTick={(v) => `${v}`}
			/>,
		);
		expect(screen.getByText("Carga")).toBeInTheDocument();
	});

	it("should render empty state when data is empty", () => {
		render(<LineChartCard title="Empty Line" data={[]} />);
		expect(screen.getByText("Empty Line")).toBeInTheDocument();
		expect(screen.getByText("Sem dados disponíveis")).toBeInTheDocument();
	});
});
