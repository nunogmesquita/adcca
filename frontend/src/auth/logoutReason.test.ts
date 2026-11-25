import { describe, expect, it } from "vitest";

describe("safeReturnPath", () => {
	it("keeps the site's own panel pages", async () => {
		const { safeReturnPath } = await import("./logoutReason");
		expect(safeReturnPath("/admin/faturas?mes=2026-11")).toBe("/admin/faturas?mes=2026-11");
		expect(safeReturnPath("/treinador")).toBe("/treinador");
	});

	it("refuses anything that could leave the site or the panels", async () => {
		const { safeReturnPath } = await import("./logoutReason");
		for (const bad of [
			"https://evil.example/admin",
			"//evil.example/admin",
			"/\\evil",
			"/encarregado",
			"/adminx",
		]) {
			expect(safeReturnPath(bad)).toBeNull();
		}
	});
});
