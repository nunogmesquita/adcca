import { expect, it, vi } from "vitest";
import { monthSteps, weekSteps } from "./periodSteps";

it("steps a week at a time, and offers today only from another week", () => {
	const setFocus = vi.fn();
	const steps = weekSteps({ focus: "2026-12-31", today: "2026-12-28", setFocus });
	steps.onNext();
	expect(setFocus).toHaveBeenCalledWith("2027-01-07");
	expect(steps.onToday).toBeUndefined();

	weekSteps({ focus: "2027-01-07", today: "2026-12-28", setFocus }).onToday?.();
	expect(setFocus).toHaveBeenLastCalledWith("2026-12-28");
});

it("steps a month at a time, from its first day", () => {
	const setFocus = vi.fn();
	const steps = monthSteps({ focus: "2027-01-31", today: "2027-01-02", setFocus });
	steps.onPrevious();
	expect(setFocus).toHaveBeenCalledWith("2026-12-01");
	expect(steps.onToday).toBeUndefined();
});
