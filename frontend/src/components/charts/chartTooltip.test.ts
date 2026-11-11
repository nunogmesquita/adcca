import { describe, expect, it } from "vitest";
import { money, wholeMoney } from "@/utils/money";
import { tooltipRow } from "./chartTooltip";

describe("tooltipRow", () => {
	it("shows only the value of an unnamed series, with no separator", () => {
		const row = tooltipRow(money, false);
		expect(row.separator).toBe("");
		expect(row.formatter(20, "revenue")).toEqual([money(20), ""]);
	});

	it("names the series or slice when told to", () => {
		const row = tooltipRow(money, true);
		expect(row.separator).toBe(": ");
		expect(row.formatter(20, "Carro")).toEqual([money(20), "Carro"]);
	});
});

describe("chart euros", () => {
	it("use the Portuguese decimal comma", () => {
		expect(money(20)).toMatch(/^20,00\s€$/);
		expect(wholeMoney(20.4)).toMatch(/^20\s€$/);
	});
});
