import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { ValueBox } from "./ValueBox";

afterEach(() => vi.restoreAllMocks());

const within = { left: 10, top: 20, right: 210, bottom: 120 };
const at = { x: 50, y: 40 };

describe("ValueBox", () => {
	it("shows the title and each value, with its name when it has one", () => {
		const rows = [
			{ name: "2025", value: "10 €", color: "red" },
			{ value: "20 €", color: "blue" },
		];
		render(<ValueBox values={{ title: "fev", rows }} at={at} within={within} />);
		const lines = [...screen.getByRole("status").querySelectorAll("p")];
		expect(lines.map((line) => line.textContent)).toEqual(["fev", "2025: 10 €", "20 €"]);
	});

	it("is empty when there is nothing to show", () => {
		render(<ValueBox values={null} at={at} within={within} />);
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});

	it.each([
		{ name: "after and under the point", place: at, moved: "translate(60px, 50px)" },
		{
			name: "before it at the right edge",
			place: { x: 190, y: 40 },
			moved: "translate(120px, 50px)",
		},
		{ name: "above it at the bottom", place: { x: 50, y: 110 }, moved: "translate(60px, 70px)" },
	])("sits $name", ({ place, moved }) => {
		giveSize(60, 30);
		render(<ValueBox values={{ rows: [] }} at={place} within={within} />);
		expect(screen.getByRole("status")).toHaveStyle({ transform: moved });
	});

	it("starts at the left edge when it is wider than the chart", () => {
		giveSize(300, 30);
		render(<ValueBox values={{ rows: [] }} at={at} within={within} />);
		expect(screen.getByRole("status")).toHaveStyle({ transform: "translate(10px, 50px)" });
	});
});
