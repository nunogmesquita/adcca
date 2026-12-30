import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { trainingOn } from "../attendance/trainingFixture";
import { closedDay } from "./calendarFixtures";
import { TrainingWeek } from "./TrainingWeek";

afterEach(cleanup);

const christmas = closedDay("2026-12-25", { name: "Natal" });

describe("TrainingWeek", () => {
	it("lists the seven days with what is on, the holiday and a way to add on the free ones", async () => {
		const onAdd = vi.fn();
		render(
			<TrainingWeek
				date="2026-12-23"
				today="2026-12-23"
				events={[trainingOn("a", "2026-12-22"), trainingOn("other-week", "2026-12-18")]}
				blackouts={[christmas]}
				renderEvent={(event) => <p>treino {event.id}</p>}
				onAdd={onAdd}
			/>,
		);
		const days = screen.getAllByRole("listitem");
		expect(days).toHaveLength(7);
		expect(days[1]).toHaveTextContent("treino a");
		expect(screen.queryByText("treino other-week")).toBeNull();
		expect(days[4]).toHaveTextContent("Natal");
		expect(within(days[1] as HTMLElement).queryByRole("button")).toBeNull();
		await userEvent.click(
			screen.getByRole("button", { name: /Novo treino em quarta-feira, 23 de dezembro/ }),
		);
		expect(onAdd).toHaveBeenCalledWith("2026-12-23");
	});
});
