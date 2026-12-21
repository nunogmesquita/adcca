import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GameScoreboard } from "./GameScoreboard";

afterEach(cleanup);

describe("GameScoreboard", () => {
	it("says the game is still on while it is recorded live", () => {
		render(<GameScoreboard score="3 – 1" result="win" source="LIVE" liveState="IN_PROGRESS" />);
		expect(screen.getByText("3 – 1")).toBeTruthy();
		expect(screen.getByText("Em curso")).toBeTruthy();
	});

	it("says a finished score came from the live record", () => {
		render(<GameScoreboard score="12 – 0" result="win" source="LIVE" liveState="FINISHED" />);
		expect(screen.getByText("Do jogo ao vivo")).toBeTruthy();
	});

	it("shows no caption for a typed result, and says when there is none", () => {
		const { rerender } = render(
			<GameScoreboard score="2 – 4" result="loss" source="TYPED" liveState="NONE" />,
		);
		expect(screen.queryByText("Do jogo ao vivo")).toBeNull();
		rerender(<GameScoreboard score={null} result={null} source={null} liveState="NONE" />);
		expect(screen.getByText("Sem resultado")).toBeTruthy();
	});
});
