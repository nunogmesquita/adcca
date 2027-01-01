import { render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { makePlot } from "./plot";
import { XYAxes } from "./XYAxes";

const ticks = [0, 10, 20];
const labels = ["jan", "fev", "mar"];
const plot = makePlot({
	size: { width: 270, height: 140 },
	room: { top: 0, right: 20, left: 50 },
	count: labels.length,
	ticks,
});

function renderAxes(look: Partial<ComponentProps<typeof XYAxes>> = {}) {
	if (!plot) throw new Error("no room");
	const { container } = render(
		<svg aria-hidden="true">
			<XYAxes plot={plot} ticks={ticks} labels={labels} end={270} {...look} />
		</svg>,
	);
	const [grid, line] = [...container.querySelectorAll("path")].map((path) =>
		path.getAttribute("d"),
	);
	return { grid, line, texts: [...container.querySelectorAll("text")] };
}

describe("XYAxes", () => {
	beforeEach(() => giveSize(270, 140));
	afterEach(() => vi.restoreAllMocks());

	it("writes the numbers and the names", () => {
		const { texts } = renderAxes({ formatTick: (value) => `${value}€` });
		expect(texts.map((text) => text.textContent)).toEqual([
			"0€",
			"10€",
			"20€",
			"jan",
			"fev",
			"mar",
		]);
	});

	it("keeps the highest number inside the chart", () => {
		const highest = renderAxes({ fontSize: 10 }).texts[2];
		expect(highest).toHaveAttribute("y", "8");
	});

	it("leaves out the names that don't fit", () => {
		const { texts } = renderAxes({ labelGap: 100 });
		expect(texts.slice(3).map((text) => text.textContent)).toEqual(["jan", "mar"]);
	});

	it("draws the lines behind the values as asked", () => {
		const across = "M50,110H250M50,55H250M50,0H250";
		expect(renderAxes()).toMatchObject({ grid: "", line: "M50,110H250" });
		expect(renderAxes({ grid: "across" }).grid).toBe(across);
		expect(renderAxes({ grid: "dashed" }).grid).toContain(`${across}M50,0V110`);
	});

	it("draws a line down only where a name shows, and at the edges", () => {
		const down = (labelGap: number) =>
			renderAxes({ grid: "dashed", labelGap }).grid?.match(/M\d+(?=,0V)/g);
		expect(down(5)).toEqual(["M50", "M50", "M150", "M250", "M250"]);
		expect(down(100)).toEqual(["M50", "M50", "M250", "M250"]);
	});
});
