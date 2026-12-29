import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SubmissionOutcome } from "./SubmissionOutcome";

afterEach(cleanup);

describe("SubmissionOutcome", () => {
	it("shows each activity's place with its WhatsApp group and calendar", () => {
		render(
			<SubmissionOutcome
				result={{
					enrollments: [
						{ sport: "Futsal", level: "PETIZES", status: "WAITLISTED", waitlistPosition: 2 },
					],
					whatsappLinks: [
						{ sport: "Futsal", level: "PETIZES", link: "https://chat.whatsapp.com/x" },
					],
					calendarLinks: [
						{ sport: "Futsal", level: "PETIZES", link: "https://calendar.google.com/x" },
					],
				}}
			/>,
		);

		expect(screen.getByRole("listitem")).toHaveTextContent("Futsal — PETIZES");
		expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
			"https://chat.whatsapp.com/x",
			"https://calendar.google.com/x",
		]);
	});
});
