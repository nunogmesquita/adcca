import { describe, expect, it } from "vitest";
import { LICENSE_WARNING_DAYS, licenseStatus } from "./licenseStatus";

const TODAY = "2026-10-16";

describe("licenseStatus", () => {
	it("has nothing to say without a licence date", () => {
		expect(licenseStatus(null, TODAY)).toBeNull();
		expect(licenseStatus(undefined, TODAY)).toBeNull();
		expect(licenseStatus("", TODAY)).toBeNull();
	});

	it("is expired from the day after the licence ends", () => {
		expect(licenseStatus("2026-10-15", TODAY)).toBe("expired");
		expect(licenseStatus("2025-01-01", TODAY)).toBe("expired");
	});

	it("is still valid, though expiring, on the last day", () => {
		expect(licenseStatus(TODAY, TODAY)).toBe("expiring");
	});

	it("starts warning 30 days ahead, and not a day sooner", () => {
		expect(LICENSE_WARNING_DAYS).toBe(30);
		expect(licenseStatus("2026-11-15", TODAY)).toBe("expiring");
		expect(licenseStatus("2026-11-16", TODAY)).toBeNull();
	});

	it("is fine when the licence runs long", () => {
		expect(licenseStatus("2027-06-30", TODAY)).toBeNull();
	});

	it("defaults to today", () => {
		expect(licenseStatus("2000-01-01")).toBe("expired");
		expect(licenseStatus("2999-01-01")).toBeNull();
	});
});
