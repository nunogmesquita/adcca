import type { RowGrouping } from "@/components/table/DataRowList";
import { campStatus, statusLabel } from "@/components/ui/status";
import type { FilterDef } from "./useAdminList";

/** A Férias booking or a Colónias place, as far as its status goes. */
type CampPlace = Readonly<{ status: string; waitlisted: boolean }>;

/** The camp statuses, in list order: what needs the admin first. */
const CAMP_STATUSES = ["PENDING", "WAITLISTED", "INVOICED", "CANCELLED"] as const;

/**
 * Groups a camp list by status, the waiting list apart from the pending places; billed and
 * cancelled ones start collapsed. [summary] is the group's total (each camp prices differently).
 */
export function campStatusGrouping<K extends string, R extends CampPlace>(
	summary: (rows: R[]) => string,
): RowGrouping<K, R> {
	return {
		of: (row) => campStatus(row),
		column: "status" as K,
		groups: [
			{ key: "PENDING", label: statusLabel("camp", "PENDING"), tone: "warning" },
			{ key: "WAITLISTED", label: statusLabel("camp", "WAITLISTED"), tone: "warning" },
			{ key: "INVOICED", label: statusLabel("camp", "INVOICED"), tone: "success", collapsed: true },
			{
				key: "CANCELLED",
				label: statusLabel("camp", "CANCELLED"),
				tone: "neutral",
				collapsed: true,
			},
		],
		summary,
	};
}

/** The status filter of a camp list, matched with [matchesCampStatus]. */
export function campStatusFilter(label: string, placeholder: string): FilterDef {
	return {
		key: "status",
		label,
		placeholder,
		options: CAMP_STATUSES.map((status) => ({ value: status, label: statusLabel("camp", status) })),
	};
}

/** Whether the place has the status picked in the filter (the waiting list is its own). */
export function matchesCampStatus(place: CampPlace, value: string): boolean {
	return campStatus(place) === value;
}
