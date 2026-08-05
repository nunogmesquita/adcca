import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BarChartCard } from "./BarChartCard";

afterEach(() => {
	cleanup();
});

describe("BarChartCard", () => {
	it("should render title with data", () => {
		const data = [
			{ label: "Jan", values: { revenue: 500, costs: 200 } },
			{ label: "Feb", values: { revenue: 600, costs: 300 } },
		];
		render(
			<BarChartCard
				title="Year Comparison"
				data={data}
				colors={{ revenue: "#4F4677", costs: "#E8A87C" }}
			/>,
		);
		expect(screen.getByText("Year Comparison")).toBeInTheDocument();
	});

	it("should render empty state when data is empty", () => {
		render(<BarChartCard title="Empty Bar" data={[]} colors={{}} />);
		expect(screen.getByText("Empty Bar")).toBeInTheDocument();
		expect(screen.getByText("Sem dados disponíveis")).toBeInTheDocument();
	});
});
