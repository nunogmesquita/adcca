import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { playedGame } from "./calendarFixtures";
import { GameResultText } from "./GameResultText";

afterEach(cleanup);

describe("GameResultText", () => {
	it.each([
		[5, 0, "V 5-0", "bg-status-success-bg"],
		[2, 2, "E 2-2", "bg-status-warning-bg"],
		[1, 3, "D 1-3", "bg-status-danger-bg"],
	])("colours %i-%i by its outcome", (goalsFor, goalsAgainst, score, tone) => {
		render(<GameResultText event={playedGame(goalsFor, goalsAgainst)} />);
		expect(screen.getByText(score)).toHaveClass(tone);
		expect(screen.getByText(score).parentElement).toHaveTextContent(`${score}, CR Candoso`);
	});

	it("shows nothing for a game without a result", () => {
		const { container } = render(<GameResultText event={playedGame(null, null)} />);
		expect(container).toBeEmptyDOMElement();
	});
});
