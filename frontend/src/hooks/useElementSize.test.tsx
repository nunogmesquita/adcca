import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { useElementSize } from "./useElementSize";

/** Tells the observers that something changed size, as the browser would. */
let resized = () => {};

beforeEach(() => {
	vi.stubGlobal(
		"ResizeObserver",
		class {
			constructor(callback: () => void) {
				resized = callback;
			}
			observe() {}
			disconnect() {}
		},
	);
});
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function Room() {
	const [ref, size] = useElementSize<HTMLDivElement>();
	return <div ref={ref}>{size ? `${size.width} x ${size.height}` : "no room"}</div>;
}

it("gives an element's size and keeps it up to date", () => {
	giveSize(400, 200);
	render(<Room />);
	expect(screen.getByText("400 x 200")).toBeInTheDocument();

	giveSize(300, 200);
	act(() => resized());
	expect(screen.getByText("300 x 200")).toBeInTheDocument();

	// Hidden, for example by a tab.
	giveSize(0, 0);
	act(() => resized());
	expect(screen.getByText("no room")).toBeInTheDocument();
});
