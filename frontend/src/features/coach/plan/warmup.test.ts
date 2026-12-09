import { describe, expect, it } from "vitest";
import type { WarmupBlock, WarmupContent } from "@/api/coachWarmup";
import { moveBlock, removeBlock, setBlock, warmupStart } from "./warmup";

const block = (title: string, minutes = 5): WarmupBlock => ({
	title,
	minutes,
	text: null,
	sourceExerciseId: null,
	joined: false,
});
const content: WarmupContent = {
	field: [block("A", 10), block("B", 16)],
	goalkeeper: [block("C")],
};

describe("warmup", () => {
	it("starts early enough to end before kick-off", () => {
		expect(warmupStart("11:00", content)).toBe("10h28");
	});

	it("adds, replaces and removes blocks", () => {
		expect(setBlock(content, "goalkeeper", null, block("D")).goalkeeper).toHaveLength(2);
		expect(setBlock(content, "field", 1, block("E")).field[1]?.title).toBe("E");
		expect(removeBlock(content, "field", 0).field.map((b) => b.title)).toEqual(["B"]);
	});

	it("moves a block within its track, stopping at the ends", () => {
		expect(moveBlock(content, "field", 0, 1).field.map((b) => b.title)).toEqual(["B", "A"]);
		expect(moveBlock(content, "field", 0, -1)).toBe(content);
	});
});

describe("setBlock on a shared block", () => {
	const b = (title: string, minutes: number, joined = false) => ({
		title,
		text: null,
		minutes,
		sourceExerciseId: null,
		joined,
	});

	it("gives the other track's shared block at the same minute the same exercise", () => {
		const content = {
			field: [b("Ativar", 4), b("Oposição", 4, true)],
			goalkeeper: [b("Figuras", 4), b("Oposição", 5, true)],
		};
		const next = setBlock(content, "field", 1, { ...b("Oposição", 6, true), text: "2x1+GR" });
		expect(next.goalkeeper[1]).toEqual({ ...b("Oposição", 6, true), text: "2x1+GR" });
		expect(next.goalkeeper[0]).toEqual(b("Figuras", 4));
	});

	it("leaves the other track alone when nothing shared lines up", () => {
		const content = { field: [b("Oposição", 4, true)], goalkeeper: [b("Figuras", 4)] };
		expect(setBlock(content, "field", 0, b("Oposição", 6, true)).goalkeeper).toEqual([
			b("Figuras", 4),
		]);
	});
});
