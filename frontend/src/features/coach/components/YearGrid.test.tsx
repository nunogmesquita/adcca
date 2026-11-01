import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SeasonPlan } from "@/api/coachPlan";
import { YearGrid } from "./YearGrid";

afterEach(cleanup);

const block = {
	id: "b1",
	name: "Contenção",
	startsOn: "2026-09-07",
	endsOn: "2026-09-20",
	principles: [],
	objectives: [],
};
const plan: SeasonPlan = {
	competitiveStart: "2026-10-03",
	competitiveEnd: "2027-05-29",
	objectives: null,
	questions: null,
	blocks: [block],
};

function show() {
	const handlers = { onSelectDay: vi.fn(), onSelectBlock: vi.fn() };
	render(
		<YearGrid
			months={["2026-09", "2026-10"]}
			today="2026-09-14"
			plan={plan}
			events={[]}
			blackouts={[]}
			{...handlers}
		/>,
	);
	return handlers;
}

describe("YearGrid", () => {
	it("shows the months, the block and the periods", () => {
		show();
		expect(screen.getByText("setembro")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Contenção" })).toBeTruthy();
		expect(screen.getByText("Pré-competitivo")).toBeTruthy();
		expect(screen.getByText("Período competitivo")).toBeTruthy();
	});

	it("opens a day and a block", async () => {
		const handlers = show();
		await userEvent.click(screen.getByRole("button", { name: "2026-09-10" }));
		expect(handlers.onSelectDay).toHaveBeenCalledWith("2026-09-10");
		await userEvent.click(screen.getByRole("button", { name: "Contenção" }));
		expect(handlers.onSelectBlock).toHaveBeenCalledWith(block);
	});
});
