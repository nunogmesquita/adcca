import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SeasonPlan } from "@/api/coachPlan";
import { YearGrid } from "./YearGrid";

vi.mock("@/hooks/useMediaQuery", () => ({ useIsPhone: () => true }));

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

describe("YearGrid on a phone", () => {
	it("shows each month as a small calendar with its blocks, all tappable", async () => {
		const onSelectDay = vi.fn();
		const onSelectBlock = vi.fn();
		render(
			<YearGrid
				months={["2026-09", "2026-10"]}
				today="2026-09-14"
				plan={plan}
				events={[]}
				blackouts={[]}
				onSelectDay={onSelectDay}
				onSelectBlock={onSelectBlock}
			/>,
		);
		expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);

		await userEvent.click(screen.getByRole("button", { name: "2026-09-14" }));
		expect(onSelectDay).toHaveBeenCalledWith("2026-09-14");

		await userEvent.click(screen.getByRole("button", { name: "Contenção" }));
		expect(onSelectBlock).toHaveBeenCalledWith(block);
	});
});
