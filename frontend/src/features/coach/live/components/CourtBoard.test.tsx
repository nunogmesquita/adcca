import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CourtBoard } from "./CourtBoard";

afterEach(cleanup);

const onCourt = ["Ana", "Rui", "Marta", "João"].map((name, i) => ({
	id: `p${i}`,
	name,
	jerseyNumber: i + 1,
}));

function show(over = {}) {
	const handlers = { onTapPlayer: vi.fn(), onTapEmpty: vi.fn() };
	render(
		<CourtBoard
			onCourt={onCourt}
			goalkeeperId="p0"
			stints={{ p1: 62 }}
			tactic="GR+3x1"
			sanctions={[]}
			picking={false}
			enabled
			{...handlers}
			{...over}
		/>,
	);
	return handlers;
}

describe("CourtBoard", () => {
	it("marks the goalkeeper and shows each stint", () => {
		show();
		expect(screen.getByRole("button", { name: /Ana, GR/ })).toBeTruthy();
		expect(screen.getByRole("button", { name: /Rui/ }).textContent).toContain("01:02");
	});

	it("says who was tapped", async () => {
		const handlers = show({ picking: true });
		await userEvent.click(screen.getByRole("button", { name: /Marta/ }));
		expect(handlers.onTapPlayer).toHaveBeenCalledWith("p2");
	});

	it("shows a sanction with its countdown, and lets the place be filled once it ends", async () => {
		const running = show({ sanctions: [109], picking: true });
		expect(screen.getByText("01:49")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: /Em sanção/ }));
		expect(running.onTapEmpty).not.toHaveBeenCalled();
		cleanup();
		const ended = show({ sanctions: [0], picking: true });
		await userEvent.click(screen.getByRole("button", { name: /Em sanção/ }));
		expect(ended.onTapEmpty).toHaveBeenCalled();
	});
});
