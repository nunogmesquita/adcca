import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { MonthGrid } from "./MonthGrid";

vi.mock("@/hooks/useMediaQuery", () => ({ useIsPhone: () => true }));

afterEach(cleanup);

const events = [
	{
		id: "t1",
		type: "TRAINING",
		utNumber: 14,
		startsAt: "2026-11-03T19:00:00Z",
		endsAt: "2026-11-03T20:30:00Z",
	},
] as TeamEvent[];

describe("MonthGrid on a phone", () => {
	it("lists the weeks down the page with only the days that have something on, and its free days to add to", async () => {
		const onSelectDay = vi.fn();
		render(
			<MemoryRouter>
				<MonthGrid
					onSelectEvent={vi.fn()}
					onSelectDay={onSelectDay}
					month="2026-11"
					seasonStart="2026-09-01"
					events={events}
					blackouts={[
						{
							id: "b",
							kind: "TEAM",
							name: "Pausa",
							startDate: "2026-11-20",
							endDate: "2026-11-20",
							teamId: null,
						},
					]}
					blocks={[]}
				/>
			</MemoryRouter>,
		);
		expect(screen.getAllByRole("heading", { level: 3 }).length).toBeGreaterThanOrEqual(4);
		expect(screen.getByRole("button", { name: /Treino/ })).toBeInTheDocument();
		expect(screen.getByText("Pausa")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Novo evento em .*11 de novembro/ }));
		expect(onSelectDay).toHaveBeenCalledWith("2026-11-11");
	});
});
