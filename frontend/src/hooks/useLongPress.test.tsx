import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LONG_PRESS_MS, useLongPress } from "./useLongPress";

function Row({ onLong, onOpen }: Readonly<{ onLong: () => void; onOpen: () => void }>) {
	const press = useLongPress(onLong);
	return (
		<button type="button" {...press.handlers} onClick={() => !press.consumeClick() && onOpen()}>
			linha
		</button>
	);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe("useLongPress", () => {
	it("fires after a held press and swallows the click that follows", () => {
		// Given
		const onLong = vi.fn();
		const onOpen = vi.fn();
		render(<Row onLong={onLong} onOpen={onOpen} />);
		const row = screen.getByRole("button");

		// When
		fireEvent.pointerDown(row, { clientX: 10, clientY: 10 });
		act(() => vi.advanceTimersByTime(LONG_PRESS_MS));
		fireEvent.pointerUp(row);
		fireEvent.click(row);

		// Then
		expect(onLong).toHaveBeenCalledOnce();
		expect(onOpen).not.toHaveBeenCalled();
	});

	it("treats a quick tap as a click", () => {
		// Given
		const onLong = vi.fn();
		const onOpen = vi.fn();
		render(<Row onLong={onLong} onOpen={onOpen} />);
		const row = screen.getByRole("button");

		// When
		fireEvent.pointerDown(row, { clientX: 10, clientY: 10 });
		act(() => vi.advanceTimersByTime(100));
		fireEvent.pointerUp(row);
		fireEvent.click(row);

		// Then
		expect(onLong).not.toHaveBeenCalled();
		expect(onOpen).toHaveBeenCalledOnce();
	});

	it("cancels when the finger moves, as when scrolling", () => {
		// Given
		const onLong = vi.fn();
		render(<Row onLong={onLong} onOpen={vi.fn()} />);
		const row = screen.getByRole("button");

		// When
		fireEvent.pointerDown(row, { clientX: 10, clientY: 10 });
		fireEvent.pointerMove(row, { clientX: 10, clientY: 40 });
		act(() => vi.advanceTimersByTime(LONG_PRESS_MS));

		// Then
		expect(onLong).not.toHaveBeenCalled();
	});
});
