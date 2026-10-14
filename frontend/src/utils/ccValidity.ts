/**
 * Why a CC validity deserves a warning when it is entered: already past, or ending before the
 * season does (the federation and insurance need a valid CC all season). Dates are "YYYY-MM-DD",
 * which compare correctly as strings.
 */
export type CcValidityIssue = "expired" | "beforeSeasonEnd";

export function ccValidityIssue(
	ccValidity: string | null | undefined,
	seasonEndDate: string | null | undefined,
	today: string = new Date().toLocaleDateString("sv-SE"),
): CcValidityIssue | null {
	if (!ccValidity) return null;
	if (ccValidity < today) return "expired";
	if (seasonEndDate && ccValidity < seasonEndDate) return "beforeSeasonEnd";
	return null;
}
