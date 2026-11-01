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
