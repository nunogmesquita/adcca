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
});
