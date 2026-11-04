import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AttendanceSummary } from "./AttendanceSummary";

afterEach(cleanup);

describe("AttendanceSummary", () => {
	it("counts the latest month and lists the sessions on request", () => {
		render(
			<AttendanceSummary
				attendance={{
					months: [{ month: "2026-10", present: 11, late: 0, excused: 1, absent: 1 }],
					sessions: [{ date: "2026-10-06", team: "Sub-11 A", status: "EXCUSED" }],
				}}
			/>,
		);

		expect(screen.getByText("Presenças em outubro")).toBeInTheDocument();
		expect(screen.getByText("11")).toBeInTheDocument();
		expect(screen.queryByText("Falta justificada")).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Por treino" }));

		expect(screen.getByText("Falta justificada")).toBeInTheDocument();
	});

	it("says when nothing was recorded yet", () => {
		render(<AttendanceSummary attendance={{ months: [], sessions: [] }} />);
		expect(screen.getByText("Ainda não há presenças registadas.")).toBeInTheDocument();
	});
});
