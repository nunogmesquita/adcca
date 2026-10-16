import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CalendarMonth } from "./CalendarMonth";
import { holiday, training } from "./calendarFixtures";

afterEach(cleanup);

function show(onSelectEvent = vi.fn(), onAddEvent = vi.fn()) {
	render(
		<CalendarMonth
			month="2026-10"
			today="2026-10-13"
			events={[training("a", "2026-10-13", 1), training("b", "2026-10-15", 2)]}
			blackouts={[holiday]}
			onSelectEvent={onSelectEvent}
			onAddEvent={onAddEvent}
		/>,
	);
}

describe("CalendarMonth", () => {
	it("lays the month out in whole weeks with a header row", () => {
		show();
		expect(screen.getByText("Seg")).toBeInTheDocument();
		expect(screen.getByText("Dom")).toBeInTheDocument();
		// 1 Oct 2026 is a Thursday, so the grid starts on Monday 28 Sep and ends Sunday 1 Nov.
		expect(screen.getByRole("button", { name: /^2026-09-28:/ })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /^2026-11-01:/ })).toBeInTheDocument();
	});

	it("counts the events on each day", () => {
		show();
		expect(screen.getByRole("button", { name: "2026-10-13: 1 eventos" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "2026-10-14: 0 eventos" })).toBeInTheDocument();
	});

	it("opens a day's events underneath when it is picked, and adds an event there", async () => {
		const onSelectEvent = vi.fn();
		const onAddEvent = vi.fn();
		show(onSelectEvent, onAddEvent);
		expect(screen.queryByRole("region")).not.toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "2026-10-15: 1 eventos" }));
		const panel = screen.getByRole("region", { name: "2026-10-15" });
		await userEvent.click(within(panel).getByRole("button", { name: /UT 2/ }));
		expect(onSelectEvent).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));

		await userEvent.click(within(panel).getByRole("button", { name: "Novo evento" }));
		expect(onAddEvent).toHaveBeenCalledWith("2026-10-15");
	});

	it("names a holiday in the day's panel", async () => {
		show();
		await userEvent.click(screen.getByRole("button", { name: "2026-10-05: 0 eventos" }));
		expect(screen.getByText("Sem treino: Implantação da República")).toBeInTheDocument();
	});
});
