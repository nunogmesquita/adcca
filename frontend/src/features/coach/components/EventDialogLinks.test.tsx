import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { training } from "./calendarFixtures";
import { EventDialog } from "./EventDialog";

afterEach(cleanup);

function show(event: ReturnType<typeof training> | null, hrefs = true) {
	render(
		<MemoryRouter>
			<EventDialog
				event={event}
				defaults={{ date: "2026-10-13", location: null }}
				onSave={vi.fn()}
				onClose={vi.fn()}
				attendanceHref={hrefs ? "../presencas/ev1" : undefined}
				planHref={hrefs ? "../treinos/ev1" : undefined}
			/>
		</MemoryRouter>,
	);
}

describe("EventDialog links to a training's plan and attendance", () => {
	it("offers both for an existing training", () => {
		show(training("ev1", "2026-10-13", 3));
		expect(screen.getByRole("link", { name: "Plano" })).toHaveAttribute("href", "/treinos/ev1");
		expect(screen.getByRole("link", { name: "Presenças" })).toHaveAttribute(
			"href",
			"/presencas/ev1",
		);
	});

	it("offers neither for a new event", () => {
		show(null, false);
		expect(screen.queryByRole("link", { name: "Plano" })).not.toBeInTheDocument();
		expect(screen.queryByRole("link", { name: "Presenças" })).not.toBeInTheDocument();
	});
});
