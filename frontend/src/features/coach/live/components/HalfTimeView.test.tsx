import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveEvent } from "../liveGame";
import { HalfTimeView } from "./HalfTimeView";

afterEach(cleanup);

const goal = {
	id: "g",
	half: 1,
	second: 390,
	seq: 1,
	team: "US",
	type: "GOAL",
	outcome: null,
	athleteId: null,
	athleteInId: null,
	recordedAt: "",
} as LiveEvent;
const players = [
	{ id: "a", name: "Rui", jerseyNumber: 4 },
	{ id: "b", name: "Pedro", jerseyNumber: 5 },
];

describe("HalfTimeView", () => {
	it("offers to complete a goal and shows who played least first", async () => {
		const onComplete = vi.fn();
		render(
			<HalfTimeView
				events={[goal]}
				teamName="Iniciados A"
				opponent="GD Vilar"
				players={players}
				played={{ a: 600 }}
				enabled
				onComplete={onComplete}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Completar" }));
		expect(onComplete).toHaveBeenCalledWith(goal);
		const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
		expect(rows[1]).toContain("Pedro");
		expect(rows[2]).toContain("Rui");
	});
});
