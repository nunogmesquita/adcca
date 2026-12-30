import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enrolledAthlete } from "./activityFixtures";
import { EmailParentsButton } from "./EmailParentsButton";

afterEach(cleanup);

describe("EmailParentsButton", () => {
	it("renders a mailto link with deduped ACTIVE parents as BCC", () => {
		render(
			<EmailParentsButton
				athletes={[
					enrolledAthlete({ athleteId: "1", parentEmail: "a@x.pt" }),
					enrolledAthlete({ athleteId: "2", parentEmail: "b@x.pt" }),
					enrolledAthlete({
						athleteId: "3",
						parentEmail: "w@x.pt",
						enrollmentStatus: "WAITLISTED",
					}),
				]}
				sport="Futsal"
				level="Iniciados"
			/>,
		);

		const link = screen.getByRole("link");
		const href = link.getAttribute("href") ?? "";
		expect(href).toContain("bcc=a%40x.pt%2Cb%40x.pt");
		expect(href).not.toContain("w%40x.pt");
	});

	it("copies the addresses to the clipboard", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.assign(navigator, { clipboard: { writeText } });

		render(
			<EmailParentsButton
				athletes={[enrolledAthlete({ parentEmail: "a@x.pt" })]}
				sport="Futsal"
				level="Iniciados"
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: /copiar/i }));
		expect(writeText).toHaveBeenCalledWith("a@x.pt");
	});

	it("shows an empty-state message when there are no eligible recipients", () => {
		render(
			<EmailParentsButton
				athletes={[enrolledAthlete({ suspended: true })]}
				sport="Futsal"
				level="Iniciados"
			/>,
		);
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});
});
