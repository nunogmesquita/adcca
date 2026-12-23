import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Metric } from "@/api/coachPhysical";
import { AssessmentGrid } from "./AssessmentGrid";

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
	{
		id: "m2",
		code: "SPRINT_10",
		name: "Sprint 10 m",
		unit: "s",
		higherIsBetter: false,
		builtin: true,
	},
];
const athletes = [
	{ athleteId: "a1", name: "Ana Reis", jerseyNumber: 7 },
	{ athleteId: "a2", name: "Rui Faria", jerseyNumber: null },
];

function show(grid: Record<string, string> = {}) {
	const onChange = vi.fn();
	render(<AssessmentGrid athletes={athletes} metrics={metrics} grid={grid} onChange={onChange} />);
	return onChange;
}

describe("AssessmentGrid", () => {
	it("has a column per test, with its unit, and a row per athlete", () => {
		show();
		expect(
			screen.getByRole("columnheader", { name: /Salto vertical \(CMJ\)\s*cm/ }),
		).toBeInTheDocument();
		expect(screen.getByRole("columnheader", { name: /Sprint 10 m\s*s/ })).toBeInTheDocument();
		expect(screen.getByRole("rowheader", { name: /7\s*Ana Reis/ })).toBeInTheDocument();
		expect(screen.getByRole("rowheader", { name: "Rui Faria" })).toBeInTheDocument();
	});

	it("reports what is typed in a cell, keyed by athlete and test", async () => {
		const onChange = show();
		await userEvent.type(screen.getByLabelText("Sprint 10 m: Rui Faria"), "2");
		expect(onChange).toHaveBeenCalledWith("a2|m2", "2");
	});

	it("shows what was already there, and flags something that is not a number", () => {
		show({ "a1|m1": "31,5", "a1|m2": "abc" });
		expect(screen.getByLabelText("Salto vertical (CMJ): Ana Reis")).toHaveValue("31,5");
		expect(screen.getByLabelText("Salto vertical (CMJ): Ana Reis")).not.toHaveAttribute(
			"aria-invalid",
		);
		expect(screen.getByLabelText("Sprint 10 m: Ana Reis")).toHaveAttribute("aria-invalid", "true");
	});

	it("marks a test N/A and takes it back", async () => {
		const onChange = show({ "a2|m2": "N/A" });
		await userEvent.click(
			screen.getByRole("button", { name: "Não se aplica: Sprint 10 m: Ana Reis" }),
		);
		expect(onChange).toHaveBeenLastCalledWith("a1|m2", "N/A");
		const marked = screen.getByRole("button", { name: "Não se aplica: Sprint 10 m: Rui Faria" });
		expect(marked).toHaveAttribute("aria-pressed", "true");
		expect(screen.queryByLabelText("Sprint 10 m: Rui Faria")).not.toBeInTheDocument();
		await userEvent.click(marked);
		expect(onChange).toHaveBeenLastCalledWith("a2|m2", "");
	});

	it("leaves the goalkeeper tests to the goalkeepers, still showing what others had", () => {
		const gr: Metric = {
			id: "g1",
			code: "GR_ABERTURA",
			name: "GR, abertura lateral",
			unit: "cm",
			higherIsBetter: true,
			builtin: true,
		};
		const squad = [
			{ athleteId: "a1", name: "Ana Reis", jerseyNumber: 1, position: "GR" as const },
			{ athleteId: "a2", name: "Rui Faria", jerseyNumber: 7, position: "ALA" as const },
			{ athleteId: "a3", name: "Gil Sá", jerseyNumber: 8, position: null },
		];
		const props = { athletes: squad, metrics: [gr], grid: { "a3|g1": "170" }, onChange: vi.fn() };
		const { rerender } = render(<AssessmentGrid {...props} positions />);
		expect(screen.getAllByRole("textbox")).toHaveLength(1);
		expect(screen.getByLabelText("GR, abertura lateral: Ana Reis")).toBeInTheDocument();
		expect(screen.getByText("Só GR")).toBeInTheDocument();
		expect(screen.getByText("170")).toBeInTheDocument();
		// Below the age positions are recorded, nobody is a GR yet: every cell can be filled in.
		rerender(<AssessmentGrid {...props} />);
		expect(screen.getAllByRole("textbox")).toHaveLength(3);
	});
});
