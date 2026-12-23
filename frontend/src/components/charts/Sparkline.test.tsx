import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Sparkline } from "./Sparkline";

afterEach(cleanup);

describe("Sparkline", () => {
	it("draws the highest value at the top and marks the last", () => {
		const { container } = render(<Sparkline values={[1, 3, 2]} width={110} height={30} />);
		expect(container.querySelector("polyline")).toHaveAttribute("points", "5,25 55,5 105,15");
		expect(container.querySelector("circle")).toHaveAttribute("cx", "105");
	});

	it("is a dot with one value and nothing with none", () => {
		const { container, rerender } = render(<Sparkline values={[4]} width={110} height={30} />);
		expect(container.querySelector("circle")).toHaveAttribute("cx", "55");
		rerender(<Sparkline values={[]} />);
		expect(container).toBeEmptyDOMElement();
	});
});
