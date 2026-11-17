import { describe, expect, it } from "vitest";
import { activitiesUrl } from "./activitiesUrl";

describe("activitiesUrl", () => {
	it("returns to the list on the activity's season", () => {
		expect(activitiesUrl("/admin", "2025/2026")).toBe("/admin/atividades?epoca=2025%2F2026");
		expect(activitiesUrl("/admin", undefined)).toBe("/admin/atividades");
	});
});
