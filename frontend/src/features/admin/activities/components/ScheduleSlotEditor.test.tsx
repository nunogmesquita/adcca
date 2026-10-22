import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { newScheduleEntry, type ScheduleEntry } from "../scheduleEntries";
import { ScheduleSlotEditor } from "./ScheduleSlotEditor";

function Harness() {
	const [schedule, setSchedule] = useState<ScheduleEntry[]>([
		newScheduleEntry({ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }),
	]);
	return <ScheduleSlotEditor schedule={schedule} onChange={setSchedule} />;
}

describe("ScheduleSlotEditor", () => {
	it("keeps focus while typing a full time into a pre-filled slot", async () => {
		const user = userEvent.setup();
		const { container } = render(<Harness />);
		const start = container.querySelectorAll<HTMLInputElement>('input[type="time"]')[0];
		if (!start) throw new Error("start input missing");

		await user.clear(start);
		await user.type(start, "18:30");

		const after = container.querySelectorAll<HTMLInputElement>('input[type="time"]')[0];
		expect(after).toBe(start);
		expect(start.value).toBe("18:30");
		expect(screen.getAllByRole("combobox")).toHaveLength(1);
	});
});
