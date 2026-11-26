import { describe, expect, it } from "vitest";
import { peopleExportSubsets } from "./peopleExportSubsets";

const people = [
	{ name: "Rui", sports: ["Futsal", "Xadrez"] },
	{ name: "Ana", sports: ["Voleibol"] },
];

describe("peopleExportSubsets", () => {
	const [bySport, byPerson] = peopleExportSubsets(people, {
		sportsOf: (p) => p.sports,
		nameOf: (p) => p.name,
		sportKey: "sports",
	});

	it("offers each sport and each person, in Portuguese order", () => {
		expect(bySport?.options.map((o) => o.value)).toEqual(["Futsal", "Voleibol", "Xadrez"]);
		expect(byPerson?.options.map((o) => o.value)).toEqual(["Ana", "Rui"]);
	});

	it("matches a row on one of its exported sports, or on its name", () => {
		expect(bySport?.matches({ sports: "Futsal, Xadrez" }, "Xadrez")).toBe(true);
		expect(bySport?.matches({ sports: "Futsal" }, "Fut")).toBe(false);
		expect(byPerson?.matches({ name: "Ana" }, "Ana")).toBe(true);
	});
});
