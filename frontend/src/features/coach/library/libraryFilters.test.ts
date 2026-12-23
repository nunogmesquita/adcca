import { describe, expect, it } from "vitest";
import { fromSearch, toSearch } from "./libraryFilters";

describe("library filters in the address", () => {
	it("come back as they went", () => {
		const filters = { q: "rondo 4x2", players: 8, authorId: "c1", goalkeeper: false };
		expect(fromSearch(new URLSearchParams(toSearch(filters)))).toEqual(filters);
		expect(fromSearch(new URLSearchParams(toSearch({ principle: "P1" })))).toEqual({
			principle: "P1",
		});
	});

	it("ignore what makes no sense", () => {
		expect(fromSearch(new URLSearchParams("jogadores=muitos"))).toEqual({});
	});
});
