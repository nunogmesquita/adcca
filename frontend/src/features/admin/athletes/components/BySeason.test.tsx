import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BySeason } from "./BySeason";

function show(items: { name: string; season: string }[]) {
	render(
		<BySeason current="2026/2027" items={items}>
			{(inSeason) => <p>{inSeason.map((item) => item.name).join(", ")}</p>}
		</BySeason>,
	);
}

describe("BySeason", () => {
	it("has no heading while everything is in the current season", () => {
		show([
			{ name: "Futsal", season: "2026/2027" },
			{ name: "Xadrez", season: "2026/2027" },
		]);

		expect(screen.getByText("Futsal, Xadrez")).toBeInTheDocument();
		expect(screen.queryByRole("heading")).not.toBeInTheDocument();
	});

	it("puts each season under its heading, the earliest first", () => {
		show([
			{ name: "Voleibol", season: "2027/2028" },
			{ name: "Futsal", season: "2026/2027" },
		]);

		expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
			"Época 2026/2027",
			"Época 2027/2028",
		]);
	});

	it("names the season when there is nothing in the current one", () => {
		show([{ name: "Voleibol", season: "2027/2028" }]);

		expect(screen.getByRole("heading", { name: "Época 2027/2028" })).toBeInTheDocument();
	});
});
