import { describe, expect, it } from "vitest";
import type { ColoniasEnrollmentResponse } from "@/api/colonias";
import { createColoniasEnrollmentsConfig } from "./coloniasEnrollments.config";

const place = (status: string, waitlisted: boolean) =>
	({ status, waitlisted }) as ColoniasEnrollmentResponse;

describe("Colónias list status", () => {
	const config = createColoniasEnrollmentsConfig("ed-1");

	it("tells a place on the waiting list from a pending one, in groups and filters", () => {
		const waiting = place("PENDING", true);
		const pending = place("PENDING", false);

		expect(config.grouping?.of(waiting)).toBe("WAITLISTED");
		expect(config.matchesFilter?.(waiting, "status", "PENDING")).toBe(false);
		expect(config.matchesFilter?.(waiting, "status", "WAITLISTED")).toBe(true);
		expect(config.matchesFilter?.(pending, "status", "PENDING")).toBe(true);
		expect(config.exportMapper?.(waiting).status).toBe("Lista de espera");
	});

	it("shows the school year by its label, in the list and the export", () => {
		const row = { ...place("PENDING", false), schoolYear: "ANO_3" } as ColoniasEnrollmentResponse;
		expect(config.exportMapper?.(row).schoolYear).toBe("3.º Ano");
	});
});
