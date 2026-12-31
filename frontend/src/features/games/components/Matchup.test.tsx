import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Matchup } from "./Matchup";

afterEach(cleanup);

const GAME = {
	homeAway: "HOME",
	opponent: "GD Fontelo",
	opponentInitials: "GF",
	opponentCrestUrl: "https://x/fontelo.png",
} as const;

/** The crests and names in the order they are drawn. */
function drawn(container: HTMLElement): string[] {
	return [...container.querySelectorAll("img, span")]
		.filter((el) => el.childElementCount === 0)
		.map((el) => el.getAttribute("src") ?? el.textContent ?? "")
		.map((shown) => (shown.includes("logo-adcca") ? "our crest" : shown));
}

describe("Matchup", () => {
	it("puts each crest beside its own team, ours first at home", () => {
		const { container } = render(<Matchup game={GAME} />);

		expect(drawn(container)).toEqual([
			"our crest",
			"ADCCA",
			"vs",
			"https://x/fontelo.png",
			"GD Fontelo",
		]);
	});

	it("puts the opponent first when it plays at home", () => {
		const { container } = render(<Matchup game={{ ...GAME, homeAway: "AWAY" }} />);

		expect(drawn(container)).toEqual([
			"https://x/fontelo.png",
			"GD Fontelo",
			"vs",
			"our crest",
			"ADCCA",
		]);
	});

	it("shows the initials of an opponent with no crest", () => {
		render(<Matchup game={{ ...GAME, opponentCrestUrl: null }} />);

		expect(screen.getByText("GF")).toBeInTheDocument();
	});

	it("reads as one sentence, with our team's name where the list is of one team", () => {
		render(
			<button type="button">
				<Matchup game={GAME} ourName="Iniciados A" />
			</button>,
		);

		expect(screen.getByRole("button", { name: "Iniciados A vs GD Fontelo" })).toBeInTheDocument();
	});
});
