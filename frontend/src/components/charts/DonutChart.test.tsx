import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DonutChart } from "./DonutChart";

/** Half of the ring, at the top, then a quarter on the left, nothing, and a quarter on the right. */
const slices = [
	{ name: "Mensalidades", value: 50, color: "red" },
	{ name: "Equipamentos", value: 25, color: "blue" },
	{ name: "Loja", value: 0, color: "grey" },
	{ name: "Colónias", value: 25, color: "green" },
];
const renderDonut = (values = slices) =>
	render(<DonutChart label="Receita" slices={values} format={(value) => `${value} €`} />);

describe("DonutChart", () => {
	it("draws the parts that are worth something, in their colours", () => {
		const { container } = renderDonut();
		const fills = [...container.querySelectorAll("path")].map((path) => path.getAttribute("fill"));
		expect(fills).toEqual(["red", "blue", "green"]);
	});

	it.each([
		{ where: "top", x: 88, y: 33, says: "Mensalidades: 50 €" },
		{ where: "lower left", x: 49, y: 127, says: "Equipamentos: 25 €" },
		{ where: "lower right", x: 127, y: 127, says: "Colónias: 25 €" },
	])("names the part under the pointer at the $where", ({ x, y, says }) => {
		renderDonut();
		fireEvent.pointerMove(screen.getByRole("application"), { clientX: x, clientY: y });
		expect(screen.getByRole("status")).toHaveTextContent(says);
	});

	it.each([
		{ where: "the hole", x: 88, y: 88 },
		{ where: "a corner", x: 2, y: 2 },
	])("says nothing over $where", ({ x, y }) => {
		renderDonut();
		fireEvent.pointerMove(screen.getByRole("application"), { clientX: x, clientY: y });
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});

	it("draws a single part as a whole ring", () => {
		const { container } = renderDonut(slices.slice(0, 1));
		expect(container.querySelector("path")?.getAttribute("d")).toMatch(
			/^M158\.000,88\.000A70,70,0,1,0,158\.000,88\.0/,
		);
	});

	it("leaves out a part below zero and still closes the ring", () => {
		renderDonut([{ name: "Devoluções", value: -20, color: "grey" }, ...slices]);
		// Near the end of the half that the first part takes.
		fireEvent.pointerMove(screen.getByRole("application"), { clientX: 36, clientY: 71 });
		expect(screen.getByRole("status")).toHaveTextContent("Mensalidades: 50 €");
	});

	it("draws nothing when no part is worth anything", () => {
		renderDonut(slices.slice(2, 3));
		expect(screen.queryByRole("application")).not.toBeInTheDocument();
	});
});
