import { describe, expect, it } from "vitest";
import { byName, distinct, optionsOf } from "./portugueseOrder";

describe("portugueseOrder", () => {
	it("keeps an accented name with its letter", () => {
		const people = [{ name: "Zé" }, { name: "Óscar" }, { name: "Paulo" }, { name: "Nuno" }];
		expect(people.sort(byName).map((p) => p.name)).toEqual(["Nuno", "Óscar", "Paulo", "Zé"]);
	});

	it("lists each value once, in order", () => {
		expect(distinct(["Voleibol", "Futsal", "Voleibol", "Árbitros"])).toEqual([
			"Árbitros",
			"Futsal",
			"Voleibol",
		]);
	});

	it("offers each value as an option", () => {
		expect(optionsOf(["Futsal", "Futsal"])).toEqual([{ value: "Futsal", label: "Futsal" }]);
	});
});
