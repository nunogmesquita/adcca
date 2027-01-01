import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { AthleteEnrollmentHistoryEntry } from "@/api/athletes";
import { EnrollmentHistorySection } from "./EnrollmentHistorySection";

const SENT: AthleteEnrollmentHistoryEntry = {
	submissionId: "sub-1",
	season: "2026/2027",
	selections: [
		{
			enrollmentId: "e-1",
			activityId: "a-1",
			sport: "Futsal",
			level: "Infantis",
			status: "CANCELLED",
		},
	],
	isCoachChild: false,
	createdAt: "2026-09-12T10:00:00Z",
	observations: "Às segundas só pode\ntreinar depois das 18h30.",
	byClub: false,
};
const BY_CLUB: AthleteEnrollmentHistoryEntry = {
	...SENT,
	submissionId: "sub-2",
	season: "2025/2026",
	observations: null,
	byClub: true,
};

function show(history: AthleteEnrollmentHistoryEntry[], linked = true) {
	render(
		<MemoryRouter>
			<EnrollmentHistorySection history={history} athleteGender="M" linked={linked} />
		</MemoryRouter>,
	);
}

afterEach(cleanup);

describe("EnrollmentHistorySection", () => {
	it("opens each enrolment as the parent sent it", () => {
		show([SENT]);

		const card = screen.getByRole("link", { name: /Época 2026\/2027/ });
		expect(card).toHaveAttribute("href", "/admin/inscricoes/sub-1");
		expect(card).toHaveTextContent("12/09/2026");
		expect(card).toHaveTextContent("Futsal — Infantis");
	});

	it("shows what the parent wrote with it, line by line", () => {
		show([SENT]);

		const note = screen.getByText(/treinar depois das 18h30\./);
		expect(note).toHaveTextContent(/^Observações: Às segundas só pode/);
		expect(note).toHaveClass("whitespace-pre-line");
	});

	it("says when the coach's-child discount applies", () => {
		show([{ ...SENT, isCoachChild: true }]);

		expect(screen.getByText("Filho de treinador")).toBeInTheDocument();
	});

	it("says which ones the club added, which open nothing", () => {
		show([BY_CLUB]);

		expect(screen.getByText("Adicionada pela secretaria")).toBeInTheDocument();
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	it("links nothing for a coach", () => {
		show([{ ...SENT, observations: null }], false);

		expect(screen.getByText("Época 2026/2027")).toBeInTheDocument();
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	it("says when there are none", () => {
		show([]);

		expect(screen.getByText("Sem inscrições registadas.")).toBeInTheDocument();
	});
});
