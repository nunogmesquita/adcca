import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TrustStrip } from "./TrustStrip";

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe("TrustStrip", () => {
	it("pairs each figure with its label, years counted from the founding year", () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2026, 9, 15));
		render(<TrustStrip />);

		const terms = screen.getAllByRole("term").map((el) => el.textContent);
		const values = screen.getAllByRole("definition").map((el) => el.textContent);
		expect(terms).toEqual([
			"atletas",
			"modalidades",
			"anos de clube, desde 2011",
			"equipas federadas em Braga",
		]);
		expect(values).toEqual(["300+", "8", "15", "AF e AV"]);
	});
});
