import { describe, expect, it } from "vitest";
import { csvCell, csvContent, csvRow } from "./csv";

describe("csvCell", () => {
	it("quotes every cell and doubles inner quotes", () => {
		expect(csvCell("Maria")).toBe('"Maria"');
		expect(csvCell('O "Zé"')).toBe('"O ""Zé"""');
		expect(csvCell("a;b\nc")).toBe('"a;b\nc"');
	});

	it.each(["=1+1", "+351 912", "-cmd", "@SUM(A1)", "\tx", "\rx", '=HYPERLINK("http://x")'])(
		"neutralises a formula-like cell %j",
		(value) => {
			expect(csvCell(value).startsWith(`"'`)).toBe(true);
		},
	);

	it("leaves plain numbers alone", () => {
		expect(csvCell("-12.50")).toBe('"-12.50"');
		expect(csvCell("+3")).toBe('"+3"');
		expect(csvCell("-7,5")).toBe('"-7,5"');
	});
});

describe("csvRow", () => {
	it("joins encoded cells with the separator", () => {
		expect(csvRow(["a", "=b"], ";")).toBe(`"a";"'=b"`);
	});
});

describe("csvContent", () => {
	it("separates cells with ; and starts with a BOM, so Portuguese Excel opens it in columns", () => {
		expect(csvContent(["Nome", "Dia"], [["Ana", "1"]])).toBe('﻿"Nome";"Dia"\n"Ana";"1"');
	});
});
