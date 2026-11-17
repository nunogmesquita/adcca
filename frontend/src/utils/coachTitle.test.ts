import { describe, expect, it } from "vitest";
import { coachTitle } from "./coachTitle";

describe("coachTitle", () => {
	it("follows the coach's gender, and stays neutral without one", () => {
		expect(coachTitle("M")).toBe("Treinador");
		expect(coachTitle("F")).toBe("Treinadora");
		expect(coachTitle(null)).toBe("Treinador(a)");
	});
});
