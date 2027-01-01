import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { XYChart } from "./XYChart";

const one = [{ name: "2026", color: "red", values: [100, null, 110] }];
const two = [...one, { name: "2025", color: "blue", values: [90, 80, 120] }];

/** The values go from 50 to 250 across, so the positions are at 50, 150 and 250. */
function renderChart(options: Partial<ComponentProps<typeof XYChart>> = {}) {
	return render(
		<XYChart
			label="Receita"
			labels={["jan", "fev", "mar"]}
			series={one}
			format={(value) => `${value} €`}
			room={{ top: 10, right: 50, left: 50 }}
			className="h-52"
			{...options}
		>
			{(plot, active) => <path data-testid="marks" d={`M${plot.x(active ?? 0)},0`} />}
		</XYChart>,
	);
}
const pointAt = (x: number) =>
	fireEvent.pointerMove(screen.getByRole("application", { name: "Receita" }), {
		clientX: x,
		clientY: 50,
	});
const lines = () =>
	[...screen.getByRole("status").querySelectorAll("p")].map((line) => line.textContent);
const numbers = (container: HTMLElement) =>
	[...container.querySelectorAll("text")].slice(0, 5).map((text) => text.textContent);

describe("XYChart", () => {
	beforeEach(() => giveSize(300, 140));
	afterEach(() => vi.restoreAllMocks());

	it("shows the value at the nearest position, and tells its marks which it is", () => {
		renderChart();
		pointAt(240);
		expect(lines()).toEqual(["mar", "110 €"]);
		expect(screen.getByTestId("marks")).toHaveAttribute("d", "M250,0");
	});

	it("names the values when there is more than one, and leaves out the missing ones", () => {
		renderChart({ series: two, titleOf: (index) => `Mês ${index + 1}` });
		pointAt(50);
		expect(lines()).toEqual(["Mês 1", "2026: 100 €", "2025: 90 €"]);
		pointAt(150);
		expect(lines()).toEqual(["Mês 2", "2025: 80 €"]);
	});

	it("starts the axis at zero, or near the lowest value when asked", () => {
		expect(numbers(renderChart().container)).toEqual(["0", "30", "60", "90", "120"]);
		expect(numbers(renderChart({ zoomed: true }).container)).toEqual([
			"99",
			"102",
			"105",
			"108",
			"111",
		]);
	});

	it("lists the series under it when asked", () => {
		renderChart({ series: two, legend: { marks: "lines", fontSize: 11 } });
		expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
			"2026",
			"2025",
		]);
	});

	it("draws nothing without values", () => {
		renderChart({
			zoomed: true,
			series: [{ name: "a", color: "red", values: [null, null, null] }],
		});
		expect(screen.queryByRole("application")).not.toBeInTheDocument();
	});

	it("leaves out a value that is not a number, instead of looking for its axis forever", () => {
		const series = (values: number[]) => [{ name: "a", color: "red", values }];
		const { container, unmount } = renderChart({ series: series([Number.NaN, 100, 110]) });
		expect(numbers(container)).toEqual(["0", "30", "60", "90", "120"]);
		unmount();
		renderChart({ zoomed: true, series: series([Number.NaN, Number.NaN, Number.NaN]) });
		expect(screen.queryByRole("application")).not.toBeInTheDocument();
	});

	it("draws nothing until it has room", () => {
		giveSize(0, 0);
		renderChart();
		expect(screen.queryByRole("application")).not.toBeInTheDocument();
	});
});
