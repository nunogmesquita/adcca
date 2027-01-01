import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ChartFrame } from "./ChartFrame";

/** One point every 10 pixels, and nothing from 100 on. */
function Frame({ values = ["a", "b", "c"] }: Readonly<{ values?: string[] }>) {
	return (
		<>
			<ChartFrame
				label="Receita"
				count={values.length}
				pointAt={({ x }) => (x < 100 ? Math.floor(x / 10) : null)}
				placeOf={(index) => ({ x: index * 10, y: 0 })}
				valuesOf={(index) => ({ rows: [{ value: values[index] ?? "", color: "red" }] })}
				within={{ left: 0, top: 0, right: 100, bottom: 100 }}
			>
				{(active) => <text>{active === null ? "none" : `point ${active}`}</text>}
			</ChartFrame>
			<button type="button">Fora</button>
		</>
	);
}

const chart = () => screen.getByRole("application", { name: "Receita" });
const box = () => screen.getByRole("status");
const touch = { pointerType: "touch" };

describe("ChartFrame", () => {
	it("shows the values under the pointer until it leaves", () => {
		render(<Frame />);
		expect(box()).toBeEmptyDOMElement();
		fireEvent.pointerMove(chart(), { clientX: 15 });
		expect(box()).toHaveTextContent("b");
		expect(screen.getByText("point 1")).toBeInTheDocument();
		fireEvent.pointerMove(chart(), { clientX: 150 });
		expect(box()).toBeEmptyDOMElement();
		fireEvent.pointerMove(chart(), { clientX: 5 });
		fireEvent.pointerLeave(chart());
		expect(box()).toBeEmptyDOMElement();
		expect(screen.getByText("none")).toBeInTheDocument();
	});

	it("keeps them after a tap, until a tap somewhere else", () => {
		render(<Frame />);
		fireEvent.pointerDown(chart(), { clientX: 25, ...touch });
		fireEvent.pointerLeave(chart(), touch);
		expect(box()).toHaveTextContent("c");
		fireEvent.pointerDown(screen.getByRole("button", { name: "Fora" }), touch);
		expect(box()).toBeEmptyDOMElement();
	});

	it("follows a finger and keeps the last values when it slides off", () => {
		render(<Frame />);
		fireEvent.pointerDown(chart(), { clientX: 25, ...touch });
		fireEvent.pointerMove(chart(), { clientX: 15, ...touch });
		fireEvent.pointerMove(chart(), { clientX: 150, ...touch });
		expect(box()).toHaveTextContent("b");
	});

	it("hides them when the touch turns out to scroll the page", () => {
		render(<Frame />);
		fireEvent.pointerDown(chart(), { clientX: 25, ...touch });
		fireEvent.pointerCancel(chart(), touch);
		expect(box()).toBeEmptyDOMElement();
	});

	it("goes through the points with the arrow keys", async () => {
		const user = userEvent.setup();
		render(<Frame />);
		await user.tab();
		expect(chart()).toHaveFocus();
		expect(box()).toHaveTextContent("a");
		await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
		expect(box()).toHaveTextContent("c");
		await user.keyboard("{ArrowLeft}");
		expect(box()).toHaveTextContent("b");
		await user.keyboard("{Escape}");
		expect(box()).toBeEmptyDOMElement();
		await user.keyboard("{ArrowLeft}");
		expect(box()).toHaveTextContent("c");
		await user.tab();
		expect(box()).toBeEmptyDOMElement();
	});

	it("shows nothing for a point that new data no longer has", () => {
		const { rerender } = render(<Frame />);
		fireEvent.pointerMove(chart(), { clientX: 25 });
		rerender(<Frame values={["a"]} />);
		expect(box()).toBeEmptyDOMElement();
	});
});
