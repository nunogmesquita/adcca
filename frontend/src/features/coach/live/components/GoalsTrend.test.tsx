import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { GoalsTrend } from "./GoalsTrend";

afterEach(cleanup);

const points = [
	{ eventId: "a", date: "2026-10-03", opponent: "CD Monte", average: 1.5 },
	{ eventId: "b", date: "2026-10-10", opponent: "GD Vilar", average: 0.75 },
];

describe("GoalsTrend", () => {
	it("names the chart and lets each game be read by hover or keyboard", async () => {
		render(<GoalsTrend points={points} band={[0, 1]} label="Golos sofridos" />);
		expect(screen.getByRole("img", { name: "Golos sofridos" })).toBeTruthy();
		await userEvent.hover(screen.getByRole("button", { name: "GD Vilar: 0,75" }));
		expect(screen.getByText("GD Vilar: 0,75")).toBeTruthy();
	});
});
