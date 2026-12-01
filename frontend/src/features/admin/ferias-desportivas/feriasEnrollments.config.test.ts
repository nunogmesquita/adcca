import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { createFeriasEnrollmentsConfig } from "./feriasEnrollments.config";

const booking = (status: string, waitlisted: boolean) =>
	({ status, waitlisted }) as FeriasDesportivasEnrollmentResponse;

describe("Férias list status", () => {
	const config = createFeriasEnrollmentsConfig("ed-1");

	it("has a waiting-list group, and filters it apart from pending bookings", () => {
		const waiting = booking("PENDING", true);

		expect(config.grouping?.groups.map((g) => g.key)).toContain(config.grouping?.of(waiting));
		expect(config.matchesFilter?.(waiting, "status", "PENDING")).toBe(false);
		expect(config.matchesFilter?.(waiting, "status", "WAITLISTED")).toBe(true);
	});
});
