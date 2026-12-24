import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { DayCard, SessionLink } from "./DayCard";

it("names the day and links each session with its Lisbon hours", () => {
	render(
		<MemoryRouter>
			<DayCard id="day" title="quinta-feira, 24 de dezembro">
				<li>
					<SessionLink
						to="/treino"
						startsAt="2026-12-24T17:15:00Z"
						endsAt="2026-12-24T18:15:00Z"
						title="Turma A"
						detail={["Karaté", null, "Dojo"]}
						badge="Por marcar"
					/>
				</li>
			</DayCard>
		</MemoryRouter>,
	);
	const card = screen.getByRole("region", { name: "quinta-feira, 24 de dezembro" });
	const link = within(card).getByRole("link", { name: /Turma A/ });
	expect(link).toHaveAttribute("href", "/treino");
	expect(link).toHaveTextContent("17:15");
	expect(link).toHaveTextContent("Karaté · Dojo");
});
