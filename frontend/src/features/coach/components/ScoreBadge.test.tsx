import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ScoreBadge } from "./ScoreBadge";

afterEach(cleanup);

describe("ScoreBadge", () => {
	it("shows the score large, in the colour of the outcome", () => {
		render(<ScoreBadge score="0 – 8" result="win" />);
		expect(screen.getByText("0 – 8")).toHaveClass("text-4xl", "bg-status-success-bg");
	});

	it("is larger still in a header, and red for a loss", () => {
		render(<ScoreBadge score="1 – 3" result="loss" size="lg" />);
		expect(screen.getByText("1 – 3")).toHaveClass("text-5xl", "bg-status-danger-bg");
	});
});
