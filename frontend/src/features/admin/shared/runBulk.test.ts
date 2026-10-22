import { describe, expect, it } from "vitest";
import { runBulk } from "./runBulk";

describe("runBulk", () => {
	it("reports what succeeded and what failed, without stopping at the first error", async () => {
		const seen: string[] = [];

		const summary = await runBulk(new Set(["a", "b", "c"]), async (id) => {
			seen.push(id);
			if (id === "b") throw new Error("tem inscrições");
		});

		expect(seen).toEqual(["a", "b", "c"]);
		expect(summary).toEqual({
			succeeded: ["a", "c"],
			failed: [{ id: "b", message: "tem inscrições" }],
		});
	});

	it("handles an empty selection", async () => {
		expect(await runBulk([], async () => {})).toEqual({ succeeded: [], failed: [] });
	});
});
