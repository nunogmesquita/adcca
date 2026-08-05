import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PieChartCard } from "./PieChartCard";

afterEach(() => {
	cleanup();
});

describe("PieChartCard", () => {
	it("should render title and legend items", () => {
		const data = [
			{ name: "Desporto", value: 1000 },
			{ name: "Aluguer", value: 500 },
		];
		render(<PieChartCard title="Revenue Breakdown" data={data} />);
		expect(screen.getByText("Revenue Breakdown")).toBeInTheDocument();
		expect(screen.getByText("Desporto")).toBeInTheDocument();
		expect(screen.getByText("Aluguer")).toBeInTheDocument();
	});

	it("should show percentages in legend", () => {
		const data = [
			{ name: "Category A", value: 750 },
			{ name: "Category B", value: 250 },
		];
		render(<PieChartCard title="Split" data={data} />);
		expect(screen.getByText("75%")).toBeInTheDocument();
		expect(screen.getByText("25%")).toBeInTheDocument();
	});

	it("should render empty state when data is empty", () => {
		render(<PieChartCard title="Empty Pie" data={[]} />);
		expect(screen.getByText("Empty Pie")).toBeInTheDocument();
		expect(screen.getByText("Sem dados disponíveis")).toBeInTheDocument();
	});
});
