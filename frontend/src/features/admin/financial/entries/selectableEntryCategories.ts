import type { FinancialCategory } from "@/api/financial";

/**
 * Categories a manual entry can be filed under: the ones that take manual entries, plus the
 * category the entry being edited already has (so editing never silently changes it).
 */
export function selectableEntryCategories(
	categories: FinancialCategory[],
	currentCategoryId?: string,
): FinancialCategory[] {
	return categories.filter((c) => c.allowsManualEntries || c.id === currentCategoryId);
}
