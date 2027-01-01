import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { BarChartCard } from "./BarChartCard";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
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

	it("shows each year's total for the month under the pointer, to the cent", () => {
		giveSize(400, 200);
		const data = [
			{ label: "jan", values: { "2025": 90, "2026": 100 } },
			{ label: "fev", values: { "2025": 80, "2026": 1500.6 } },
		];
		render(
			<BarChartCard
				title="Comparação"
				data={data}
				colors={{ "2025": "#C7B8FF", "2026": "#4F4677" }}
			/>,
		);
		const chart = screen.getByRole("application", { name: "Comparação" });
		fireEvent.pointerMove(chart, { clientX: 300, clientY: 50 });
		const lines = screen.getByRole("status").querySelectorAll("p");
		expect([...lines].map((line) => line.textContent?.replace(/\s/g, " "))).toEqual([
			"fev",
			"2025: 80,00 €",
			"2026: 1500,60 €",
		]);
	});

	it("should render empty state when data is empty", () => {
		render(<BarChartCard title="Empty Bar" data={[]} colors={{}} />);
		expect(screen.getByText("Empty Bar")).toBeInTheDocument();
		expect(screen.getByText("Sem dados disponíveis")).toBeInTheDocument();
	});
});
