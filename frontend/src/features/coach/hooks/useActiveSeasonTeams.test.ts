// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MyTeam } from "@/api/coachTeams";
import { ApiError } from "@/api/http";
import { isNotACoach, useActiveSeasonTeams } from "./useActiveSeasonTeams";

const api = vi.hoisted(() => ({ fetchMyTeams: vi.fn(), fetchSeasons: vi.fn() }));

vi.mock("@/api/coachTeams", () => ({ fetchMyTeams: api.fetchMyTeams }));
vi.mock("@/api/seasons", () => ({ fetchSeasons: api.fetchSeasons }));

const team: MyTeam = {
	id: "t1",
	name: "Iniciados A",
	sport: "Futsal",
	level: "Iniciados",
	athleteCount: 12,
	schedule: [],
	competitionSummary: null,
};

beforeEach(() => {
	api.fetchMyTeams.mockReset();
	api.fetchSeasons.mockReset().mockResolvedValue([
		{ id: "1", name: "2025/2026", active: false },
		{ id: "2", name: "2026/2027", active: true },
	]);
});

describe("useActiveSeasonTeams", () => {
	it("loads the teams of the active season", async () => {
		api.fetchMyTeams.mockResolvedValue([team]);

		const { result } = renderHook(() => useActiveSeasonTeams());

		expect(result.current.loading).toBe(true);
		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.teams).toEqual([team]);
		expect(api.fetchMyTeams).toHaveBeenCalledWith("2026/2027");
	});

	it("has no teams, and asks for none, when no season is active", async () => {
		api.fetchSeasons.mockResolvedValue([{ id: "1", name: "2025/2026", active: false }]);

		const { result } = renderHook(() => useActiveSeasonTeams());

		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.teams).toEqual([]);
		expect(api.fetchMyTeams).not.toHaveBeenCalled();
	});

	it("reports an account without a coach record as such, not as an error", async () => {
		api.fetchMyTeams.mockRejectedValue(new ApiError("Nenhum treinador", 403, "NOT_A_COACH"));

		const { result } = renderHook(() => useActiveSeasonTeams());

		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.notACoach).toBe(true);
		expect(result.current.error).toBeNull();
	});

	it("reports any other failure with its message", async () => {
		api.fetchMyTeams.mockRejectedValue(new ApiError("Sem ligação", 500));

		const { result } = renderHook(() => useActiveSeasonTeams());

		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.notACoach).toBe(false);
		expect(result.current.error).toBe("Sem ligação");
	});
});

describe("isNotACoach", () => {
	it("recognises only the server's code", () => {
		expect(isNotACoach(new ApiError("x", 403, "NOT_A_COACH"))).toBe(true);
		expect(isNotACoach(new ApiError("x", 403))).toBe(false);
		expect(isNotACoach(new Error("NOT_A_COACH"))).toBe(false);
	});
});
