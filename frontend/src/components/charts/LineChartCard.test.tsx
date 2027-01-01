import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { LineChartCard } from "./LineChartCard";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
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

	it("shows a month's total in whole euros", () => {
		giveSize(400, 200);
		const data = [
			{ label: "jan", value: 100 },
			{ label: "fev", value: 1500.6 },
		];
		render(<LineChartCard title="Receita" data={data} />);
		const chart = screen.getByRole("application", { name: "Receita" });
		fireEvent.pointerMove(chart, { clientX: 380, clientY: 50 });
		expect(screen.getByRole("status")).toHaveTextContent("fev1501 €");
	});

	it("should render empty state when data is empty", () => {
		render(<LineChartCard title="Empty Line" data={[]} />);
		expect(screen.getByText("Empty Line")).toBeInTheDocument();
		expect(screen.getByText("Sem dados disponíveis")).toBeInTheDocument();
	});
});
