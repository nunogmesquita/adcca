import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ChartCard } from "./ChartCard";

afterEach(() => {
	cleanup();
});

describe("ChartCard", () => {
	it("should render title and children", () => {
		render(
			<ChartCard title="Test Title">
				<p>Chart content</p>
			</ChartCard>,
		);
		expect(screen.getByText("Test Title")).toBeInTheDocument();
		expect(screen.getByText("Chart content")).toBeInTheDocument();
	});

	it("should render empty state when isEmpty is true", () => {
		render(
			<ChartCard title="Empty Chart" isEmpty={true}>
				<p>Should not render</p>
			</ChartCard>,
		);
		expect(screen.getByText("Empty Chart")).toBeInTheDocument();
		expect(screen.getByText("Sem dados disponíveis")).toBeInTheDocument();
		expect(screen.queryByText("Should not render")).not.toBeInTheDocument();
	});

	it("should render children when isEmpty is false", () => {
		render(
			<ChartCard title="With Data" isEmpty={false}>
				<p>Visible content</p>
			</ChartCard>,
		);
		expect(screen.getByText("Visible content")).toBeInTheDocument();
		expect(screen.queryByText("Sem dados disponíveis")).not.toBeInTheDocument();
	});
});
