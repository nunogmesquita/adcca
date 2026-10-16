import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CalendarSeason } from "./CalendarSeason";
import { holiday, training } from "./calendarFixtures";

afterEach(cleanup);

describe("CalendarSeason", () => {
	const show = (onSelectDay = vi.fn()) => {
		render(
			<CalendarSeason
				from="2026-09-01"
				to="2027-07-31"
				today="2026-10-13"
				events={[
					training("a", "2026-10-13", 1),
					{ ...training("g", "2026-10-17", 0), type: "GAME", utNumber: null },
				]}
				blackouts={[holiday]}
				onSelectDay={onSelectDay}
			/>,
		);
		return onSelectDay;
	};

	it("has a row per month of the training period, September to July", () => {
		show();
		expect(screen.getAllByRole("row")).toHaveLength(11);
		expect(screen.getByRole("rowheader", { name: /setembro/ })).toBeInTheDocument();
		expect(screen.getByRole("rowheader", { name: /julho/ })).toBeInTheDocument();
	});

	it("has a square for every day of each month", () => {
		show();
		// September 2026 to July 2027 is 334 days.
		expect(screen.getAllByRole("button")).toHaveLength(334);
	});

	it("tells a day with events and a day off apart for assistive technology", () => {
		show();
		expect(screen.getByRole("button", { name: "2026-10-13: 1" })).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "2026-10-05, Implantação da República" }),
		).toBeInTheDocument();
	});

	it("reports the day that was chosen", async () => {
		const onSelectDay = show();
		await userEvent.click(screen.getByRole("button", { name: "2026-10-17: 1" }));
		expect(onSelectDay).toHaveBeenCalledWith("2026-10-17");
	});
});
