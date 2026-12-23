import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PlayerTrendChart } from "./PlayerTrendChart";

afterEach(cleanup);

it("says each session's result and team average in words, with a dash where the player missed it", () => {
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
	expect(screen.getByRole("heading", { name: "Ana Reis, Sprint 10 m" })).toBeInTheDocument();
	expect(
		screen.getByText("12/09/2026: 1,98, equipa 1,96; 16/12/2026: —, equipa 1,93"),
	).toBeInTheDocument();
});
