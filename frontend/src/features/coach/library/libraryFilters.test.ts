import { describe, expect, it } from "vitest";
import { fromSearch, toSearch } from "./libraryFilters";

describe("library filters in the address", () => {
	it("come back as they went", () => {
		const filters = {
			q: "rondo 4x2",
			players: 8,
			authorId: "c1",
			goalkeeper: false,
			favourite: true,
		};
		expect(fromSearch(new URLSearchParams(toSearch(filters)))).toEqual(filters);
	});

	it("ignore what makes no sense", () => {
		expect(fromSearch(new URLSearchParams("jogadores=muitos"))).toEqual({});
	});
});
