import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newScheduleEntry, type ScheduleEntry } from "../scheduleEntries";
import { ScheduleSlotEditor } from "./ScheduleSlotEditor";

afterEach(cleanup);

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
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("picks the weekday with one tap and offers Monday to Friday", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		expect(screen.getAllByRole("radio")).toHaveLength(5);
		expect(screen.getByRole("radio", { name: "Segunda-feira" })).toBeChecked();

		await user.click(screen.getByText("Qua"));

		expect(screen.getByRole("radio", { name: "Quarta-feira" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "Segunda-feira" })).not.toBeChecked();
	});

	it("adds a slot and removes it again with the trash button", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		expect(screen.queryByRole("button", { name: "Remover horário" })).toBeNull();
		await user.click(screen.getByRole("button", { name: "Adicionar horário" }));
		expect(screen.getAllByRole("radiogroup")).toHaveLength(2);

		await user.click(screen.getAllByRole("button", { name: "Remover horário" })[0] as HTMLElement);
		expect(screen.getAllByRole("radiogroup")).toHaveLength(1);
	});

	it("asks for the share of the court only where it matters, and can clear it", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		const slot = newScheduleEntry({ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" });
		const { rerender } = render(<ScheduleSlotEditor schedule={[slot]} onChange={onChange} />);
		expect(screen.queryByRole("combobox")).toBeNull();

		rerender(<ScheduleSlotEditor schedule={[slot]} onChange={onChange} withCourtShare />);
		await user.selectOptions(screen.getByRole("combobox"), "1/2 campo");
		expect(onChange).toHaveBeenLastCalledWith([{ ...slot, courtShare: "HALF" }]);

		await user.selectOptions(screen.getByRole("combobox"), "Por indicar");
		expect(onChange).toHaveBeenLastCalledWith([{ ...slot, courtShare: null }]);
	});

	it("tells the admin a schedule is needed while there are no slots", () => {
		render(<ScheduleSlotEditor schedule={[]} onChange={vi.fn()} />);

		expect(screen.getByRole("alert")).toHaveTextContent("Adicione pelo menos um horário.");
	});
});
