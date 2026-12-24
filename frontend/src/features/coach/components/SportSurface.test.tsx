import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SportSurface } from "./SportSurface";

const SPORTS = [
	"Futsal",
	"Voleibol",
	"Ténis",
	"Xadrez",
	"Patinagem",
	"Ginástica",
	"Dança Criativa",
	"Karaté",
	"Adaptação ao Meio Aquático",
];
const drawing = (sport: string) =>
	render(<SportSurface sport={sport} />).container.querySelector("svg");

describe("SportSurface", () => {
	it("draws a different surface for each of the club's sports", () => {
		const drawings = SPORTS.map((sport) => drawing(sport)?.innerHTML);
		expect(drawings.every(Boolean)).toBe(true);
		expect(new Set(drawings).size).toBe(SPORTS.length);
	});

	it("is only decoration, so screen readers skip it", () => {
		expect(drawing("Voleibol")).toHaveAttribute("aria-hidden", "true");
	});

	it("draws nothing for a sport it does not know", () => {
		expect(drawing("Padel")).toBeNull();
	});
});
