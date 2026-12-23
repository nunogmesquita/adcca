import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Metric } from "@/api/coachPhysical";
import { TestInfoPanel } from "./TestInfoPanel";

afterEach(cleanup);

const metric = (over: Partial<Metric>): Metric => ({
	id: "m1",
	code: "SALTO_HORIZONTAL",
	name: "Salto horizontal",
	unit: "cm",
	higherIsBetter: true,
	builtin: true,
	...over,
});

describe("TestInfoPanel", () => {
	it("explains a built-in test and what to expect at the squad's ages, saying whose numbers they are", () => {
		render(
			<TestInfoPanel
				metric={metric({})}
				birthDates={["2012-03-04", "2012-09-01", "2011-11-20"]}
				on="2026-06-01"
				onClose={vi.fn()}
			/>,
		);
		expect(screen.getByText("A potência das pernas.")).toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(4);
		expect(
			screen.getByRole("row", { name: "13 anos 167 a 180 cm 147 a 160 cm" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("row", { name: "14 anos 180 a 194 cm 150 a 164 cm" }),
		).toBeInTheDocument();
		expect(screen.getByText(/não de atletas de futsal/)).toBeInTheDocument();
	});

	it("expects nothing where no solid study says what is normal", () => {
		render(
			<TestInfoPanel
				metric={metric({ code: "SPRINT_10", name: "Sprint 10 m" })}
				birthDates={["2012-03-04"]}
				on="2026-06-01"
				onClose={vi.fn()}
			/>,
		);
		expect(screen.queryByText("O que esperar")).not.toBeInTheDocument();
	});

	it("shows what a coach wrote about their own test, and lets them change it", async () => {
		const onEdit = vi.fn();
		render(
			<TestInfoPanel
				metric={metric({
					code: "CUSTOM_X",
					builtin: false,
					steps: "Deitar\n\nEmpurrar",
					expected: "Mais de 20",
				})}
				birthDates={[]}
				on="2026-06-01"
				onEdit={onEdit}
				onClose={vi.fn()}
			/>,
		);
		expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
			"Deitar",
			"Empurrar",
		]);
		expect(screen.getByText("Mais de 20")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Editar teste" }));
		expect(onEdit).toHaveBeenCalled();
	});

	it("says when a test has no explanation yet", () => {
		render(
			<TestInfoPanel
				metric={metric({ code: "CUSTOM_X", builtin: false })}
				birthDates={[]}
				on="2026-06-01"
				onClose={vi.fn()}
			/>,
		);
		expect(screen.getByText("Este teste ainda não tem explicação.")).toBeInTheDocument();
	});
});
