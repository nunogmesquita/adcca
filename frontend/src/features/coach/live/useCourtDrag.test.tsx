import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type DragSpot, useCourtDrag } from "./useCourtDrag";

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

function Board({
	onDrop,
	onTap,
}: {
	onDrop: (a: DragSpot, b: DragSpot) => void;
	onTap: () => void;
}) {
	const { drag, handle } = useCourtDrag(onDrop, true);
	return (
		<div>
			<button type="button" onClick={onTap} {...handle({ kind: "bench", id: "b1" }, "7 · Pedro")}>
				Pedro
			</button>
			<button type="button" {...handle({ kind: "court", id: "c1" }, "2 · Rui")}>
				Rui
			</button>
			{drag && <p>{`a arrastar ${drag.label}`}</p>}
		</div>
	);
}

const dropOn = (name: string) => {
	document.elementFromPoint = () => screen.getByRole("button", { name });
};

describe("useCourtDrag", () => {
	it("drops a bench player dragged with the mouse on a court player", () => {
		const onDrop = vi.fn();
		render(<Board onDrop={onDrop} onTap={vi.fn()} />);
		fireEvent.pointerDown(screen.getByRole("button", { name: "Pedro" }), {
			button: 0,
			pointerId: 1,
			pointerType: "mouse",
			clientX: 0,
			clientY: 0,
		});
		act(() => {
			window.dispatchEvent(
				new PointerEvent("pointermove", {
					pointerId: 1,
					pointerType: "mouse",
					clientX: 40,
					clientY: 0,
				}),
			);
		});
		expect(screen.getByText("a arrastar 7 · Pedro")).toBeInTheDocument();
		dropOn("Rui");
		act(() => {
			window.dispatchEvent(
				new PointerEvent("pointerup", { pointerId: 1, clientX: 40, clientY: 0 }),
			);
		});
		expect(onDrop).toHaveBeenCalledWith({ kind: "bench", id: "b1" }, { kind: "court", id: "c1" });
		expect(screen.queryByText(/a arrastar/)).not.toBeInTheDocument();
	});

	it("lets a finger scroll past, and drags only after it holds still", () => {
		vi.useFakeTimers();
		const onDrop = vi.fn();
		render(<Board onDrop={onDrop} onTap={vi.fn()} />);
		const pedro = screen.getByRole("button", { name: "Pedro" });
		fireEvent.pointerDown(pedro, {
			button: 0,
			pointerId: 2,
			pointerType: "touch",
			clientX: 0,
			clientY: 0,
		});
		act(() => {
			window.dispatchEvent(
				new PointerEvent("pointermove", {
					pointerId: 2,
					pointerType: "touch",
					clientX: 0,
					clientY: 40,
				}),
			);
			vi.advanceTimersByTime(400);
		});
		expect(screen.queryByText(/a arrastar/)).not.toBeInTheDocument();

		fireEvent.pointerDown(pedro, {
			button: 0,
			pointerId: 3,
			pointerType: "touch",
			clientX: 0,
			clientY: 0,
		});
		act(() => {
			vi.advanceTimersByTime(300);
		});
		expect(screen.getByText("a arrastar 7 · Pedro")).toBeInTheDocument();
	});
});
