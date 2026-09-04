import { describe, expect, it } from "vitest";

import type { ActivityResponse } from "@/api/client";
import { computeFeeRows } from "./schedulesFeeRows";

function activity(overrides: Partial<ActivityResponse>): ActivityResponse {
	return {
		id: "id",
		sport: "Futsal",
		level: "Iniciados",
		season: "2025/2026",
		schedule: [],
		coach: null,
		price: 25,
		location: "Pavilhão",
		program: "Regular",
		birthYears: [],
		schoolYears: [],
		startDate: null,
		note: null,
		insuranceFee: null,
		annualEnrollmentFee: null,
		...overrides,
	};
}

describe("computeFeeRows", () => {
	it("groups sports that share the same combined total", () => {
		const rows = computeFeeRows([
			activity({ sport: "Futsal", insuranceFee: 10, annualEnrollmentFee: 20 }),
			activity({ sport: "Voleibol", insuranceFee: 15, annualEnrollmentFee: 15 }),
		]);

		expect(rows).toEqual([{ sports: ["Futsal", "Voleibol"], total: 30 }]);
	});

	it("keeps sports with different totals in separate rows, sorted by first sport", () => {
		const rows = computeFeeRows([
			activity({ sport: "Xadrez", insuranceFee: 10, annualEnrollmentFee: 10 }),
			activity({ sport: "Futsal", insuranceFee: 10, annualEnrollmentFee: 20 }),
		]);

		expect(rows).toEqual([
			{ sports: ["Futsal"], total: 30 },
			{ sports: ["Xadrez"], total: 20 },
		]);
	});

	it("treats a missing individual fee as 0 within a configured activity, and omits fully unconfigured sports", () => {
		const rows = computeFeeRows([
			activity({ sport: "Ginástica", insuranceFee: null, annualEnrollmentFee: null }),
			activity({ sport: "Dança", insuranceFee: 5, annualEnrollmentFee: null }),
		]);

		expect(rows).toEqual([{ sports: ["Dança"], total: 5 }]);
	});

	it("uses the most common total per sport when activities disagree", () => {
		const rows = computeFeeRows([
			activity({ sport: "Futsal", level: "Iniciados", insuranceFee: 10, annualEnrollmentFee: 20 }),
			activity({ sport: "Futsal", level: "Juvenis", insuranceFee: 10, annualEnrollmentFee: 20 }),
			activity({ sport: "Futsal", level: "Seniores", insuranceFee: 15, annualEnrollmentFee: 15 }),
		]);

		expect(rows).toEqual([{ sports: ["Futsal"], total: 30 }]);
	});

	it("breaks ties in most-common total by taking the highest value", () => {
		const rows = computeFeeRows([
			activity({ sport: "Futsal", level: "A", insuranceFee: 10, annualEnrollmentFee: 20 }),
			activity({ sport: "Futsal", level: "B", insuranceFee: 20, annualEnrollmentFee: 20 }),
		]);

		expect(rows).toEqual([{ sports: ["Futsal"], total: 40 }]);
	});

	it("does not let unconfigured levels outvote the one level with a fee set", () => {
		// Regression test: 3 levels with no fee configured (null/null) should not
		// drown out the 1 level that does have insurance + enrollment fee set.
		const rows = computeFeeRows([
			activity({ sport: "Voleibol", level: "Minis A" }),
			activity({ sport: "Voleibol", level: "Minis B" }),
			activity({ sport: "Voleibol", level: "Iniciadas" }),
			activity({ sport: "Voleibol", level: "Infantis", insuranceFee: 25, annualEnrollmentFee: 30 }),
		]);

		expect(rows).toEqual([{ sports: ["Voleibol"], total: 55 }]);
	});

	it("omits a sport where every activity is unconfigured", () => {
		const rows = computeFeeRows([
			activity({ sport: "Xadrez", level: "A" }),
			activity({ sport: "Xadrez", level: "B" }),
		]);

		expect(rows).toEqual([]);
	});

	it("groups by sport, ignoring level differences", () => {
		const rows = computeFeeRows([
			activity({
				sport: "Voleibol",
				level: "Iniciados",
				insuranceFee: 10,
				annualEnrollmentFee: 20,
			}),
			activity({ sport: "Voleibol", level: "Juvenis", insuranceFee: 10, annualEnrollmentFee: 20 }),
		]);

		expect(rows).toEqual([{ sports: ["Voleibol"], total: 30 }]);
	});

	it("returns an empty list for no activities", () => {
		expect(computeFeeRows([])).toEqual([]);
	});
});
