import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { AssessmentList } from "./AssessmentList";

afterEach(cleanup);

const show = (assessments: Parameters<typeof AssessmentList>[0]["assessments"]) =>
	render(
		<MemoryRouter>
			<AssessmentList
				assessments={assessments}
				newHref="avaliacoes/nova"
				hrefFor={(id) => `avaliacoes/${id}`}
			/>
		</MemoryRouter>,
	);

describe("AssessmentList", () => {
	it("lists the sessions with date, size and a link to each, and one to add another", () => {
		show([
			{
				id: "s1",
				assessedOn: "2026-10-10",
				title: "Início de época",
				window: null,
				retestOf: null,
				athletes: 12,
				values: 36,
			},
			{
				id: "s2",
				assessedOn: "2026-06-01",
				title: null,
				window: null,
				retestOf: null,
				athletes: 10,
				values: 10,
			},
		]);
		expect(screen.getByText("Início de época")).toBeInTheDocument();
		expect(screen.getByText(/10\/10\/2026 · 12 atletas · 36 resultados/)).toBeInTheDocument();
		expect(screen.getByText("Avaliação de 01/06/2026")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Abrir avaliação: Início de época" })).toHaveAttribute(
			"href",
			"/avaliacoes/s1",
		);
		expect(screen.getByRole("link", { name: "Nova avaliação" })).toHaveAttribute(
			"href",
			"/avaliacoes/nova",
		);
	});

	it("says what to do when there are none", () => {
		show([]);
		expect(screen.getByText(/Ainda não há avaliações/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Nova avaliação" })).toBeInTheDocument();
	});
});
