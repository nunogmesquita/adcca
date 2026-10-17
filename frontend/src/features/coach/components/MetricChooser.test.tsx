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
			<MetricChooser metrics={metrics} selectedIds={["m1"]} onToggle={onToggle} onAdd={vi.fn()} />,
		);
		expect(screen.getByRole("checkbox", { name: "Salto vertical (CMJ)" })).toBeChecked();
		expect(screen.getByRole("checkbox", { name: "Teste 505" })).not.toBeChecked();
		await userEvent.click(screen.getByRole("checkbox", { name: "Teste 505" }));
		expect(onToggle).toHaveBeenCalledWith("m2");
	});

	it("offers to add a test", async () => {
		const onAdd = vi.fn();
		render(<MetricChooser metrics={metrics} selectedIds={[]} onToggle={vi.fn()} onAdd={onAdd} />);
		await userEvent.click(screen.getByRole("button", { name: "Nova prova" }));
		expect(onAdd).toHaveBeenCalled();
	});
});
