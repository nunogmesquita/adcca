import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TrophyCount } from "./TrophyCount";

afterEach(cleanup);

describe("TrophyCount", () => {
	it("shows the cup, the count and the finals and podiums", () => {
		render(<TrophyCount titles={7} sport="Futsal" others={12} />);

		expect(screen.getByRole("img", { name: "A taça da ADCCA" })).toBeInTheDocument();
		expect(screen.getByText("7")).toBeInTheDocument();
		expect(screen.getByText("títulos de Futsal")).toBeInTheDocument();
		expect(screen.getByText("e 12 finais e pódios")).toBeInTheDocument();
	});

	it("speaks of one title and one result in the singular", () => {
		render(<TrophyCount titles={1} sport="Voleibol" others={1} />);

		expect(screen.getByText("título de Voleibol")).toBeInTheDocument();
		expect(screen.getByText("e 1 final ou pódio")).toBeInTheDocument();
	});

	it("says nothing of other results when there are none", () => {
		render(<TrophyCount titles={2} sport="Futsal" others={0} />);

		expect(screen.queryByText(/finais/)).toBeNull();
	});
});
