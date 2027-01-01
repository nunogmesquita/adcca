import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ChartLegend } from "./ChartLegend";

const series = [
	{ name: "Ana Reis", color: "red", values: [] },
	{ name: "Média da equipa", color: "blue", values: [] },
];

it.each([
	{ marks: "bars", sample: "rect" },
	{ marks: "lines", sample: "circle" },
] as const)("names each series beside a sample of its $marks", ({ marks, sample }) => {
	render(<ChartLegend series={series} marks={marks} fontSize={11} />);
	const items = screen.getAllByRole("listitem");
	expect(items.map((item) => item.textContent)).toEqual(["Ana Reis", "Média da equipa"]);
	for (const item of items) expect(item.querySelector(sample)).toBeInTheDocument();
});
