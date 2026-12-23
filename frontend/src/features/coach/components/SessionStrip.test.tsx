import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { SessionStrip } from "./SessionStrip";

afterEach(cleanup);

const training = (id: string, day: string, attendance?: TeamEvent["attendance"]): TeamEvent => ({
	id,
	type: "TRAINING",
	title: null,
	startsAt: `${day}T17:15:00Z`,
	endsAt: `${day}T18:15:00Z`,
	location: null,
	notes: null,
	version: 0,
	utNumber: null,
	attendance,
});

describe("SessionStrip", () => {
	it("gives each day its count, what is missing or that it is still to come, and marks the open one", () => {
		render(
			<MemoryRouter>
				<SessionStrip
					trainings={[
						training("a", "2026-12-11", { present: 9, total: 12 }),
						training("b", "2026-12-18"),
						training("c", "2027-01-08"),
					]}
					selectedId="b"
					today="2026-12-18"
					hrefOf={(x) => `/presencas/${x.id}`}
				/>
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("link", { name: /11 de dezembro: presenças guardadas, 9 de 12/ }),
		).toHaveTextContent("9 de 12");
		const open = screen.getByRole("link", { name: /18 de dezembro: presenças por marcar/ });
		expect(open).toHaveAttribute("aria-current", "page");
		expect(open).toHaveTextContent("Marcar");
		const next = screen.getByRole("link", { name: /8 de janeiro: por acontecer/ });
		expect(next).toHaveTextContent("Em breve");
		expect(next).toHaveAttribute("href", "/presencas/c");
	});
});
