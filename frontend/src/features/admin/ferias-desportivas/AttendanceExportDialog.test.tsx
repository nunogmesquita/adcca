import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { attendees } from "./AttendanceExportDialog";

function booking(id: string, status: string, waitlisted: boolean) {
	return { id, status, waitlisted } as FeriasDesportivasEnrollmentResponse;
}

describe("attendees", () => {
	it("keeps confirmed bookings only: not the cancelled ones, nor the days on the waiting list", () => {
		const list = [
			booking("confirmed", "INVOICED", false),
			booking("waiting", "PENDING", true),
			booking("cancelled", "CANCELLED", false),
		];

		expect(attendees(list).map((b) => b.id)).toEqual(["confirmed"]);
	});
});
