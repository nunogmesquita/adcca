import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScheduleOverlapDialog } from "./ScheduleOverlapDialog";

afterEach(cleanup);

const overlap = {
	first: { weekday: "MONDAY", startTime: "17:00", endTime: "18:30" },
	second: { weekday: "MONDAY", startTime: "18:00", endTime: "19:00" },
};

describe("ScheduleOverlapDialog", () => {
	it("lists the conflicts and saves anyway on confirm", async () => {
		const onConfirm = vi.fn();
		render(<ScheduleOverlapDialog overlaps={[overlap]} onConfirm={onConfirm} onCancel={vi.fn()} />);

		expect(screen.getByText(/17:00-18:30 e .*18:00-19:00/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Guardar mesmo assim" }));

		expect(onConfirm).toHaveBeenCalled();
	});

	it("renders nothing without overlaps", () => {
		render(<ScheduleOverlapDialog overlaps={null} onConfirm={vi.fn()} onCancel={vi.fn()} />);

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});
