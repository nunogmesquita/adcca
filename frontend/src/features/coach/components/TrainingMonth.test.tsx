import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Blackout } from "@/api/coachCalendar";
import { trainingOn } from "../attendance/trainingFixture";
import { TrainingLegend } from "./TrainingLegend";
import { TrainingMonth } from "./TrainingMonth";

afterEach(cleanup);

describe("TrainingMonth", () => {
	it("makes each training day a link that says its state, and leaves the others as numbers", () => {
		render(
			<MemoryRouter>
				<TrainingMonth
					month="2026-12"
					today="2026-12-18"
					trainings={[
						trainingOn("a", "2026-12-11", { attendance: { present: 9, total: 12 } }),
						trainingOn("b1", "2026-12-18", { attendance: { present: 9, total: 12 } }),
						trainingOn("b2", "2026-12-18", { startsAt: "2026-12-18T19:00:00Z" }),
						trainingOn("c", "2026-12-30"),
					]}
					blackouts={[]}
					hrefOf={(x) => `/presencas/${x.id}`}
				/>
			</MemoryRouter>,
		);
		expect(screen.getAllByRole("link")).toHaveLength(3);
		expect(screen.getByRole("link", { name: /11 de dezembro: Presenças guardadas/ })).toBeVisible();
		// Two on the same day: the one still to mark opens.
		expect(screen.getByRole("link", { name: /18 de dezembro: Por marcar/ })).toHaveAttribute(
			"href",
			"/presencas/b2",
		);
		expect(screen.getByRole("link", { name: /30 de dezembro: Por acontecer/ })).toBeVisible();
	});
});

describe("TrainingMonth, days with no training", () => {
	const show = (onAdd?: (day: string) => void) =>
		render(
			<MemoryRouter>
				<TrainingMonth
					month="2026-12"
					today="2026-12-18"
					trainings={[trainingOn("a", "2026-12-11")]}
					blackouts={[
						{ id: "n", name: "Natal", startDate: "2026-12-25", endDate: "2026-12-25" } as Blackout,
					]}
					hrefOf={() => "/"}
					onAdd={onAdd}
				/>
			</MemoryRouter>,
		);

	it("offers a new training on each, holidays and past days too", () => {
		const onAdd = vi.fn();
		show(onAdd);
		expect(screen.getAllByRole("button")).toHaveLength(30);
		fireEvent.click(screen.getByRole("button", { name: /25 de dezembro, Natal/ }));
		fireEvent.click(screen.getByRole("button", { name: /, 2 de dezembro/ }));
		expect(onAdd.mock.calls).toEqual([["2026-12-25"], ["2026-12-02"]]);
	});

	it("leaves them as numbers where the team can only be read", () => {
		show();
		expect(screen.queryByRole("button")).toBeNull();
	});
});

describe("TrainingLegend", () => {
	it("names the three colours", () => {
		render(<TrainingLegend />);
		expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual([
			"Presenças guardadas",
			"Por marcar",
			"Por acontecer",
		]);
	});
});
