import { describe, expect, it } from "vitest";
import { advance, slidesOf } from "./presentationSlides";
import { testPlaybook } from "./testPlaybook";

describe("presentationSlides", () => {
	const slides = slidesOf(testPlaybook());

	it("opens with the cover, then each chapter and its moves", () => {
		expect(slides.map((s) => s.kind)).toEqual(["cover", "chapter", "chapter", "move", "move"]);
	});

	it("walks a move's steps before moving on, and back again", () => {
		expect(advance(slides, 3, 0, 1)).toEqual([3, 1]);
		expect(advance(slides, 3, 1, 1)).toEqual([4, 0]);
		expect(advance(slides, 4, 0, -1)).toEqual([3, 1]);
		expect(advance(slides, 0, 0, -1)).toEqual([0, 0]);
		expect(advance(slides, 4, 0, 1)).toEqual([4, 0]);
	});
});
