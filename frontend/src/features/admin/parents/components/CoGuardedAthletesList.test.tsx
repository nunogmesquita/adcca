import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { CoGuardedAthletesList } from "./CoGuardedAthletesList";

afterEach(cleanup);

describe("CoGuardedAthletesList", () => {
	it("lists each co-guarded athlete with their main guardian", () => {
		render(
			<MemoryRouter>
				<CoGuardedAthletesList
					athletes={[
						{
							id: "a1",
							name: "Tiago Sá",
							activeSports: ["Futsal"],
							mainGuardianId: "p9",
							mainGuardianName: "Ana Sá",
							photoUrl: null,
						},
					]}
					athleteHref={(id) => `/admin/atletas/${id}`}
					parentHref={(id) => `/admin/encarregados-educacao/${id}`}
				/>
			</MemoryRouter>,
		);

		expect(screen.getByText("Co-encarregado/a de")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Tiago Sá" })).toHaveAttribute(
			"href",
			"/admin/atletas/a1",
		);
		expect(screen.getByRole("link", { name: "Ana Sá" })).toHaveAttribute(
			"href",
			"/admin/encarregados-educacao/p9",
		);
	});

	it("shows nothing for a guardian who co-guards no one", () => {
		const { container } = render(
			<CoGuardedAthletesList athletes={[]} athleteHref={() => ""} parentHref={() => ""} />,
		);
		expect(container).toBeEmptyDOMElement();
	});
});
