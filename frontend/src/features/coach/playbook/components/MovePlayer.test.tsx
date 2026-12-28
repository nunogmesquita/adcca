import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DiagramFrame } from "@/api/coachMoves";
import { HOLD_MS, MOVE_MS } from "../moveAnimation";
import { MovePlayer } from "./MovePlayer";

const at = (x: number, note: string): DiagramFrame => ({
	view: "FULL",
	note,
	items: [{ kind: "PLAYER", x, y: 10, side: "OURS", label: "FX" }],
});

let tick: FrameRequestCallback = () => {};
beforeEach(() => {
	vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
		tick = callback;
		return 1;
	});
	vi.stubGlobal("cancelAnimationFrame", vi.fn());
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe("MovePlayer", () => {
	it("moves the players from one step to the next, with each step's note", () => {
		const frames = [at(10, "Início"), at(20, "Remate")];
		render(<MovePlayer frames={frames} />);
		const x = () => Number(screen.getByText("FX").getAttribute("x"));
		act(() => tick(1000));
		expect(x()).toBe(10);
		expect(screen.getByText("Início")).toBeInTheDocument();
		act(() => tick(1000 + HOLD_MS + MOVE_MS / 2));
		expect(x()).toBeCloseTo(15);
		act(() => tick(1000 + HOLD_MS + MOVE_MS + 10));
		expect(x()).toBe(20);
		expect(screen.getByText("Remate")).toBeInTheDocument();
	});

	it("plays twice as fast at 2x", () => {
		render(<MovePlayer frames={[at(10, "Início"), at(20, "Remate")]} speed={2} />);
		act(() => tick(1000));
		act(() => tick(1000 + (HOLD_MS + MOVE_MS / 2) / 2));
		expect(Number(screen.getByText("FX").getAttribute("x"))).toBeCloseTo(15);
	});
});
