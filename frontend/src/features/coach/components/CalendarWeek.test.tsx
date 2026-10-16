import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CalendarWeek } from "./CalendarWeek";
import { holiday, training } from "./calendarFixtures";

afterEach(cleanup);

describe("CalendarWeek", () => {
	const show = (overrides = {}) => {
		const onSelectEvent = vi.fn();
		const onAddEvent = vi.fn();
		render(
			<CalendarWeek
				date="2026-10-16"
				today="2026-10-13"
				events={[training("a", "2026-10-13", 1), training("b", "2026-10-15", 2)]}
				blackouts={[]}
				onSelectEvent={onSelectEvent}
				onAddEvent={onAddEvent}
				{...overrides}
			/>,
		);
		return { onSelectEvent, onAddEvent };
	};

	it("shows the seven days of the week, Monday first", () => {
		show();
		const days = screen.getAllByRole("heading").map((h) => h.textContent);
		expect(days).toEqual(["Seg12", "Ter13", "Qua14", "Qui15", "Sex16", "Sáb17", "Dom18"]);
	});

	it("puts each event on its Lisbon day", () => {
		show();
		const tuesday = screen.getByRole("heading", { name: /Ter/ }).closest("li") as HTMLElement;
		expect(within(tuesday).getByText("UT 1")).toBeInTheDocument();
		expect(within(tuesday).queryByText("UT 2")).not.toBeInTheDocument();
	});

	it("reports a chosen event and a request to add one on a day", async () => {
		const { onSelectEvent, onAddEvent } = show();
		await userEvent.click(screen.getByRole("button", { name: /UT 2/ }));
		expect(onSelectEvent).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
		await userEvent.click(screen.getByRole("button", { name: "Novo evento: 2026-10-14" }));
		expect(onAddEvent).toHaveBeenCalledWith("2026-10-14");
	});

	it("names a holiday on its day", () => {
		show({ date: "2026-10-05", blackouts: [holiday], events: [] });
		expect(screen.getByText("Implantação da República")).toBeInTheDocument();
	});
});
