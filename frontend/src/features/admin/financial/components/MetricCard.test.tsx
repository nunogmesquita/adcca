import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetricCard } from "./MetricCard";

describe("MetricCard", () => {
	it("shows a figure and what it is, in colour only when told so", () => {
		render(
			<>
				<MetricCard label="Receita" value="100,00 €" />
				<MetricCard label="Dívida" value="40,00 €" accent="red" />
			</>,
		);
		expect(screen.getByText("Receita")).toBeInTheDocument();
		expect(screen.getByText("100,00 €")).toHaveClass("text-on-surface");
		expect(screen.getByText("40,00 €")).toHaveClass("text-primary");
	});
});
