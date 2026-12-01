import { describe, expect, it } from "vitest";
import { campStatusFilter, campStatusGrouping, matchesCampStatus } from "./campStatusList";

const waiting = { status: "PENDING", waitlisted: true };
const pending = { status: "PENDING", waitlisted: false };

describe("campStatusList", () => {
	it("groups every status, the waiting list apart from the pending places", () => {
		const grouping = campStatusGrouping<"status", typeof waiting>(() => "");
		const keys = grouping.groups.map((g) => g.key);

		expect(keys).toEqual(["PENDING", "WAITLISTED", "INVOICED", "CANCELLED"]);
		expect(grouping.of(waiting)).toBe("WAITLISTED");
		expect(grouping.of(pending)).toBe("PENDING");
	});

	it("filters by the same statuses, the waiting list on its own", () => {
		expect(campStatusFilter("Estado", "Todos").options?.map((o) => o.label)).toContain(
			"Lista de espera",
		);
		expect(matchesCampStatus(waiting, "PENDING")).toBe(false);
		expect(matchesCampStatus(waiting, "WAITLISTED")).toBe(true);
		expect(matchesCampStatus({ status: "CANCELLED", waitlisted: true }, "CANCELLED")).toBe(true);
	});
});
