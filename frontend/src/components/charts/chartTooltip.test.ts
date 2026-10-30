import { describe, expect, it } from "vitest";
import { eurosWithCents, tooltipRow, wholeEuros } from "./chartTooltip";

describe("tooltipRow", () => {
	it("shows only the value of an unnamed series, with no separator", () => {
		const row = tooltipRow(eurosWithCents, false);
		expect(row.separator).toBe("");
		expect(row.formatter(20, "revenue")).toEqual([eurosWithCents(20), ""]);
	});

	it("names the series or slice when told to", () => {
		const row = tooltipRow(eurosWithCents, true);
		expect(row.separator).toBe(": ");
		expect(row.formatter(20, "Carro")).toEqual([eurosWithCents(20), "Carro"]);
	});
});

describe("chart euros", () => {
	it("use the Portuguese decimal comma", () => {
		expect(eurosWithCents(20)).toMatch(/^20,00\s€$/);
		expect(wholeEuros(20.4)).toMatch(/^20\s€$/);
	});
});
