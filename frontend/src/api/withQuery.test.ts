import { describe, expect, it } from "vitest";
import { withQuery } from "./http";

describe("withQuery", () => {
	it("adds what has a value, in the order given", () => {
		expect(withQuery("/a", { season: "2026/2027", players: 0, goalkeeper: false })).toBe(
			"/a?season=2026%2F2027&players=0&goalkeeper=false",
		);
	});

	it("leaves out what is missing, null or empty", () => {
		expect(withQuery("/a", { season: undefined, level: null, q: "", sport: "Futsal" })).toBe(
			"/a?sport=Futsal",
		);
		expect(withQuery("/a", { season: undefined })).toBe("/a");
	});

	it("keeps a search as it was typed", () => {
		const url = new URL(withQuery("https://x.pt/a", { q: "José & Cª" }));
		expect(url.searchParams.get("q")).toBe("José & Cª");
	});
});
