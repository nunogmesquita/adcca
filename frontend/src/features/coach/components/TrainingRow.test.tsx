import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { trainingOn } from "../attendance/trainingFixture";
import { TrainingRow } from "./TrainingRow";

afterEach(cleanup);

const show = (props: Partial<React.ComponentProps<typeof TrainingRow>>) =>
	render(
		<MemoryRouter>
			<TrainingRow
				event={trainingOn("a", "2026-12-18")}
				today="2026-12-18"
				href="/presencas/a"
				{...props}
			/>
		</MemoryRouter>,
	);

describe("TrainingRow", () => {
	it("leads to the attendance, saying what is missing or how many came", () => {
		show({});
		const link = screen.getByRole("link", { name: /17:15 às 18:15/ });
		expect(link).toHaveAttribute("href", "/presencas/a");
		expect(link).toHaveTextContent("Marcar presenças");
		cleanup();
		show({ event: trainingOn("a", "2026-12-11", { attendance: { present: 9, total: 12 } }) });
		expect(screen.getByRole("link")).toHaveTextContent("9 de 12");
		cleanup();
		show({ event: trainingOn("a", "2027-01-08") });
		expect(screen.getByRole("link")).not.toHaveTextContent("Marcar");
	});

	it("is a checkbox while choosing several", async () => {
		const onToggle = vi.fn();
		show({ selection: { selected: false, onToggle } });
		expect(screen.queryByRole("link")).toBeNull();
		await userEvent.click(screen.getByRole("checkbox", { name: /18 de dezembro, 17:15/ }));
		expect(onToggle).toHaveBeenCalledOnce();
	});

	it("opens another kind of event to be changed, unless it can only be read", async () => {
		const event = trainingOn("m", "2026-12-18", { type: "MEETING_PARENTS", title: "Reunião" });
		const onOpenOther = vi.fn();
		show({ event, onOpenOther });
		await userEvent.click(screen.getByRole("button", { name: /Reunião/ }));
		expect(onOpenOther).toHaveBeenCalledWith(event);
		cleanup();
		show({ event });
		expect(screen.getByText("Reunião")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});
});
