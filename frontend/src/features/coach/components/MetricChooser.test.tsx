import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Metric } from "@/api/coachPhysical";
import { MetricChooser } from "./MetricChooser";

afterEach(cleanup);

const metrics: Metric[] = [
	{
		id: "m1",
		code: "CMJ",
		name: "Salto vertical (CMJ)",
		unit: "cm",
		higherIsBetter: true,
		builtin: true,
	},
	{ id: "m2", code: "T505", name: "Teste 505", unit: "s", higherIsBetter: false, builtin: true },
];

describe("MetricChooser", () => {
	it("shows which tests are on and toggles one", async () => {
		const onToggle = vi.fn();
		render(
			<MetricChooser
				metrics={metrics}
				selectedIds={["m1"]}
				onToggle={onToggle}
				onExplain={vi.fn()}
				onAdd={vi.fn()}
			/>,
		);
		expect(screen.getByRole("checkbox", { name: "Salto vertical (CMJ)" })).toBeChecked();
		expect(screen.getByRole("checkbox", { name: "Teste 505" })).not.toBeChecked();
		await userEvent.click(screen.getByRole("checkbox", { name: "Teste 505" }));
		expect(onToggle).toHaveBeenCalledWith("m2");
	});

	it("offers to add a test", async () => {
		const onAdd = vi.fn();
		render(
			<MetricChooser
				metrics={metrics}
				selectedIds={[]}
				onToggle={vi.fn()}
				onExplain={vi.fn()}
				onAdd={onAdd}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Novo teste" }));
		expect(onAdd).toHaveBeenCalled();
	});

	it("folds the tests outside the escalão's battery", async () => {
		const onToggle = vi.fn();
		const { container } = render(
			<MetricChooser
				metrics={metrics}
				battery={["CMJ"]}
				selectedIds={[]}
				onToggle={onToggle}
				onExplain={vi.fn()}
				onAdd={vi.fn()}
			/>,
		);
		expect(screen.getByText("Testes do escalão")).toBeInTheDocument();
		expect(container.querySelector("details")).not.toHaveAttribute("open");
		await userEvent.click(screen.getByRole("checkbox", { name: "Salto vertical (CMJ)" }));
		expect(onToggle).toHaveBeenCalledWith("m1");
	});

	it("keeps the fold open when a test in it is chosen", () => {
		const { container } = render(
			<MetricChooser
				metrics={metrics}
				battery={["CMJ"]}
				selectedIds={["m2"]}
				onToggle={vi.fn()}
				onExplain={vi.fn()}
				onAdd={vi.fn()}
			/>,
		);
		expect(container.querySelector("details")).toHaveAttribute("open");
	});

	it("has no fold with no battery, as for other sports", () => {
		render(
			<MetricChooser
				metrics={metrics}
				selectedIds={[]}
				onToggle={vi.fn()}
				onExplain={vi.fn()}
				onAdd={vi.fn()}
			/>,
		);
		expect(screen.queryByText("Outros testes")).not.toBeInTheDocument();
	});

	it("puts the tests under what they measure and explains each", async () => {
		const onExplain = vi.fn();
		render(
			<MetricChooser
				metrics={metrics}
				selectedIds={[]}
				onToggle={vi.fn()}
				onExplain={onExplain}
				onAdd={vi.fn()}
			/>,
		);
		expect(screen.getByText("Força")).toBeInTheDocument();
		expect(screen.getByText("Mudança de direção")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Como se faz: Teste 505" }));
		expect(onExplain).toHaveBeenCalledWith(metrics[1]);
	});
});
