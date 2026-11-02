import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { QuarterShare } from "./QuarterShare";

afterEach(cleanup);

describe("QuarterShare", () => {
	it("gives the numbers in words, not only the bar", () => {
		render(<QuarterShare shares={[38, 29, 21, 12]} />);
		expect(screen.getByText("T1 38%, T2 29%, T3 21%, T4 12%")).toBeInTheDocument();
	});

	it("draws each quarter to its share", () => {
		const { container } = render(<QuarterShare shares={[40, 30, 20, 10]} />);
		const widths = [...container.querySelectorAll("[style]")].map(
			(el) => (el as HTMLElement).style.width,
		);
		expect(widths).toEqual(["40%", "30%", "20%", "10%"]);
	});
});
