import { describe, expect, it } from "vitest";
import { money, wholeMoney } from "./money";

const plain = (s: string) => s.replace(/\s/g, " ");

describe("money", () => {
	it("shows euros the Portuguese way, with a comma and the symbol after", () => {
		expect(plain(money(25.2))).toBe("25,20 €");
		expect(plain(money(-320))).toBe("\u2212320,00 €");
		expect(plain(wholeMoney(1502.4))).toBe("1502 €");
	});
});
