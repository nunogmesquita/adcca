import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EnrollmentPageFrame } from "./EnrollmentPageFrame";

vi.mock("@/api/client", () => ({
	fetchActiveSeason: vi.fn().mockResolvedValue({ name: "2026/2027" }),
}));

afterEach(cleanup);

describe("EnrollmentPageFrame", () => {
	it("puts the season under the title and names the browser tab", async () => {
		render(<EnrollmentPageFrame>conteúdo</EnrollmentPageFrame>);

		expect(screen.getByRole("heading", { name: "Inscrições" })).toBeInTheDocument();
		expect(await screen.findByText(/2026\/2027/)).toBeInTheDocument();
		expect(screen.getByText("conteúdo")).toHaveClass("max-w-2xl");
		expect(document.title).toBe("Inscrições - ADCCA");
	});
});
