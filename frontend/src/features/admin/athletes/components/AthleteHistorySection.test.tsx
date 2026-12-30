import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchAthleteHistory } from "@/api/athleteLifecycle";
import { AthleteHistorySection } from "./AthleteHistorySection";

vi.mock("@/api/athleteLifecycle", () => ({ fetchAthleteHistory: vi.fn() }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("AthleteHistorySection", () => {
	it("names what happened, why and who did it", async () => {
		vi.mocked(fetchAthleteHistory).mockResolvedValue([
			{
				type: "RESTORED",
				reason: null,
				actor: "parent:ana@example.com",
				details: null,
				createdAt: "2026-10-24T10:00:00Z",
			},
			{
				type: "ARCHIVED",
				reason: "ADMIN_ARCHIVED",
				actor: "admin:sec@adcca.pt",
				details: null,
				createdAt: "2026-10-01T10:00:00Z",
			},
			{
				type: "ARCHIVED",
				reason: "NO_LIVE_ENROLLMENTS",
				actor: "system",
				details: null,
				createdAt: "2026-09-01T10:00:00Z",
			},
		]);

		render(<AthleteHistorySection athleteId="a-1" athleteGender="F" />);

		expect(await screen.findByText("Reposta")).toBeInTheDocument();
		expect(screen.getByText("Encarregado de educação (ana@example.com)")).toBeInTheDocument();
		expect(screen.getByText("Arquivada · pela secretaria")).toBeInTheDocument();
		expect(screen.getByText("Secretaria (sec@adcca.pt)")).toBeInTheDocument();
		expect(screen.getByText("Automático")).toBeInTheDocument();
	});

	it("says when there is no history", async () => {
		vi.mocked(fetchAthleteHistory).mockResolvedValue([]);
		render(<AthleteHistorySection athleteId="a-1" athleteGender="F" />);
		expect(await screen.findByText("Sem alterações registadas.")).toBeInTheDocument();
	});
});
