import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActivityEnrolledAthlete } from "@/api/activities.ts";
import { EmailParentsButton } from "./EmailParentsButton";

afterEach(cleanup);

function athlete(overrides: Partial<ActivityEnrolledAthlete>): ActivityEnrolledAthlete {
	return {
		athleteId: overrides.athleteId ?? "a1",
		athleteName: "Atleta",
		birthDate: "2015-01-01",
		gender: "M",
		schoolYear: "ANO_4",
		parentName: "Encarregado",
		parentEmail: "parent@example.com",
		enrollmentId: "e1",
		enrollmentStatus: "ACTIVE",
		suspended: false,
		archived: false,
		...overrides,
	};
}

describe("EmailParentsButton", () => {
	it("renders a mailto link with deduped ACTIVE parents as BCC", () => {
		render(
			<EmailParentsButton
				athletes={[
					athlete({ athleteId: "1", parentEmail: "a@x.pt" }),
					athlete({ athleteId: "2", parentEmail: "b@x.pt" }),
					athlete({ athleteId: "3", parentEmail: "w@x.pt", enrollmentStatus: "WAITLISTED" }),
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
				athletes={[athlete({ parentEmail: "a@x.pt" })]}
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
				athletes={[athlete({ suspended: true })]}
				sport="Futsal"
				level="Iniciados"
			/>,
		);
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});
});
