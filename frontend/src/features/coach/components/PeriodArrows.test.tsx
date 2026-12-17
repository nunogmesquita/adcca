import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PeriodArrows } from "./PeriodArrows";

afterEach(cleanup);

function show(onToday?: () => void) {
	const onPrevious = vi.fn();
	const onNext = vi.fn();
	render(
		<PeriodArrows
			previousLabel="Semana anterior"
			nextLabel="Semana seguinte"
			onPrevious={onPrevious}
			onNext={onNext}
			onToday={onToday}
		/>,
	);
	return { onPrevious, onNext };
}

describe("PeriodArrows", () => {
	it("steps back and forward", async () => {
		const { onPrevious, onNext } = show();
		await userEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
		await userEvent.click(screen.getByRole("button", { name: "Semana seguinte" }));
		expect(onPrevious).toHaveBeenCalledOnce();
		expect(onNext).toHaveBeenCalledOnce();
	});

	it("offers no Hoje while today's period is shown", () => {
		show();
		expect(screen.queryByRole("button", { name: "Hoje" })).not.toBeInTheDocument();
	});

	it("goes back to today's period once away from it", async () => {
		const onToday = vi.fn();
		show(onToday);
		await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
		expect(onToday).toHaveBeenCalledOnce();
	});
});
