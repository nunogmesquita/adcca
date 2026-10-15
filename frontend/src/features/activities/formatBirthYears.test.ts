import { describe, expect, it } from "vitest";
import { formatBirthYears } from "./formatBirthYears";

describe("formatBirthYears", () => {
	it("returns an empty string for no years", () => {
		expect(formatBirthYears([])).toBe("");
	});

	it("shows a single year as is", () => {
		expect(formatBirthYears([2015])).toBe("2015");
	});

	it("collapses consecutive years into a range, whatever the input order", () => {
		expect(formatBirthYears([2016, 2014, 2015])).toBe("2014-2016");
	});

	it("keeps gaps as separate ranges", () => {
		expect(formatBirthYears([2010, 2011, 2014, 2016, 2017])).toBe("2010-2011, 2014, 2016-2017");
	});

	it("ignores duplicates", () => {
		expect(formatBirthYears([2015, 2015, 2016])).toBe("2015-2016");
	});
});
