import { describe, expect, it } from "vitest";
import { matchesSearch } from "./nameSearch";

describe("matchesSearch", () => {
	it("finds a name by first and last name, middle names left out, in any order", () => {
		expect(matchesSearch("Nuno Mesquita", "Nuno Henrique Mesquita")).toBe(true);
		expect(matchesSearch("mesquita nuno", "Nuno Henrique Mesquita")).toBe(true);
	});

	it("ignores accents and case", () => {
		expect(matchesSearch("joao", "João Silva")).toBe(true);
		expect(matchesSearch("JOÃO", "joao silva")).toBe(true);
	});

	it("needs every word in the same field", () => {
		expect(matchesSearch("Nuno Costa", "Nuno Henrique Mesquita")).toBe(false);
		expect(matchesSearch("Nuno Costa", "Nuno Mesquita", "Rita Costa")).toBe(false);
		expect(matchesSearch("rita costa", "Nuno Mesquita", "Rita Costa")).toBe(true);
	});

	it("matches the start of words as you type, each word only once", () => {
		expect(matchesSearch("nuno mesq", "Nuno Henrique Mesquita")).toBe(true);
		expect(matchesSearch("Atleta A", "Atleta B")).toBe(false);
		expect(matchesSearch("Atleta A", "Atleta A")).toBe(true);
		expect(matchesSearch("ana ana", "Ana Sofia")).toBe(false);
	});

	it("finds an email by any of its parts", () => {
		expect(matchesSearch("example", "ana.costa@example.com")).toBe(true);
		expect(matchesSearch("ana@exa", "ana.costa@example.com")).toBe(true);
	});

	it("lets a blank search match everything", () => {
		expect(matchesSearch("  ", "Nuno")).toBe(true);
	});
});
