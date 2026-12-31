import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { PlayerTrendChart } from "./PlayerTrendChart";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const renderChart = () =>
	render(
		<PlayerTrendChart
			title="Ana Reis, Sprint 10 m"
			note="Em s, menos é melhor"
			player="Ana Reis"
			points={[{ date: "2026-09-12", value: 1.98 }]}
			averages={[
				{ date: "2026-09-12", value: 1.96 },
				{ date: "2026-12-16", value: 1.93 },
			]}
		/>,
	);

it("says each session's result and team average in words, with a dash where the player missed it", () => {
	renderChart();
	expect(screen.getByRole("heading", { name: "Ana Reis, Sprint 10 m" })).toBeInTheDocument();
	expect(
		screen.getByText("12/09/2026: 1,98, equipa 1,96; 16/12/2026: —, equipa 1,93"),
	).toBeInTheDocument();
});

it("shows the player beside the team on a session, and the team alone where the player missed it", () => {
	giveSize(400, 250);
	renderChart();
	const chart = screen.getByRole("application", { name: "Ana Reis, Sprint 10 m" });
	const lines = () =>
		[...screen.getByRole("status").querySelectorAll("p")].map((line) => line.textContent);

	fireEvent.pointerMove(chart, { clientX: 76, clientY: 50 });
	expect(lines()).toEqual(["12/09", "Ana Reis: 1,98", "Média da equipa: 1,96"]);
	fireEvent.pointerMove(chart, { clientX: 368, clientY: 50 });
	expect(lines()).toEqual(["16/12", "Média da equipa: 1,93"]);
});
