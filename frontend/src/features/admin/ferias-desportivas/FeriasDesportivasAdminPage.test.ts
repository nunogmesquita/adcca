import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { defaultTab } from "./FeriasDesportivasAdminPage";

const edition = (type: string, startDate: string, isOpen: boolean) =>
	({ type, startDate, isOpen }) as FeriasDesportivasEdition;

describe("defaultTab", () => {
	it("opens on the open edition", () => {
		expect(
			defaultTab([
				edition("SEPTEMBER", "2026-09-01", false),
				edition("CHRISTMAS", "2026-12-21", true),
			]),
		).toBe("CHRISTMAS");
	});

	it("opens on the next edition to start when none is open", () => {
		expect(
			defaultTab(
				[edition("SEPTEMBER", "2026-09-01", false), edition("EASTER", "2027-03-29", false)],
				"2026-11-27",
			),
		).toBe("EASTER");
	});

	it("falls back to September with no editions", () => {
		expect(defaultTab([])).toBe("SEPTEMBER");
	});
});
