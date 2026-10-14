import { describe, expect, it } from "vitest";
import { ccValidityIssue } from "./ccValidity";

describe("ccValidityIssue", () => {
	const today = "2026-10-14";
	const seasonEnd = "2027-07-31";

	it("flags a past validity as expired", () => {
		expect(ccValidityIssue("2026-10-13", seasonEnd, today)).toBe("expired");
	});

	it("flags a validity that ends before the season does", () => {
		expect(ccValidityIssue("2027-03-01", seasonEnd, today)).toBe("beforeSeasonEnd");
	});

	it("accepts a validity that lasts the season", () => {
		expect(ccValidityIssue("2027-07-31", seasonEnd, today)).toBeNull();
	});

	it("ignores an empty validity", () => {
		expect(ccValidityIssue("", seasonEnd, today)).toBeNull();
	});

	it("still flags expired when the season end is unknown", () => {
		expect(ccValidityIssue("2026-01-01", null, today)).toBe("expired");
		expect(ccValidityIssue("2027-03-01", null, today)).toBeNull();
	});
});
