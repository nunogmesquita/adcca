import { describe, expect, it } from "vitest";
import type { FinancialCategory } from "@/api/financial";
import { selectableEntryCategories } from "./selectableEntryCategories";

function category(id: string, allowsManualEntries: boolean): FinancialCategory {
	return {
		id,
		name: id,
		type: "REVENUE",
		systemKey: allowsManualEntries ? null : "MONTHLY_FEE",
		allowsManualEntries,
		createdAt: null,
	};
}

describe("selectableEntryCategories", () => {
	const categories = [category("rent", true), category("fees", false)];

	it("should hide the categories filled from invoices", () => {
		expect(selectableEntryCategories(categories).map((c) => c.id)).toEqual(["rent"]);
	});

	it("should keep the current category of the entry being edited", () => {
		expect(selectableEntryCategories(categories, "fees").map((c) => c.id)).toEqual([
			"rent",
			"fees",
		]);
	});
});
