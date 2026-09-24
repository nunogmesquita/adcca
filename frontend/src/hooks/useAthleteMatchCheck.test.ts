import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", () => ({
	matchAthlete: vi.fn(),
}));

import { matchAthlete } from "@/api/client";
import { useAthleteMatchCheck } from "./useAthleteMatchCheck";

const baseInput = {
	name: "João Silva",
	birthDate: "2015-03-10",
	nif: "",
	cc: "",
	niss: "",
	healthNumber: "",
};

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.clearAllMocks();
	vi.useRealTimers();
});

describe("useAthleteMatchCheck", () => {
	it("does not call the API without enough signal", () => {
		renderHook(() => useAthleteMatchCheck({ ...baseInput, name: "", birthDate: "" }));
		vi.advanceTimersByTime(1000);
		expect(matchAthlete).not.toHaveBeenCalled();
	});

	it("does not call the API when disabled", () => {
		renderHook(() => useAthleteMatchCheck(baseInput, false));
		vi.advanceTimersByTime(1000);
		expect(matchAthlete).not.toHaveBeenCalled();
	});

	it("debounces then returns a confident match", async () => {
		vi.mocked(matchAthlete).mockResolvedValue({
			tier: "CONFIDENT",
			athleteId: "abc-123",
			hasPriorEnrollment: true,
			alreadyEnrolledThisSeason: false,
		});

		const { result } = renderHook(() => useAthleteMatchCheck(baseInput));

		expect(matchAthlete).not.toHaveBeenCalled();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(500);
		});

		expect(matchAthlete).toHaveBeenCalledOnce();
		expect(result.current?.athleteId).toBe("abc-123");
	});

	it("ignores a NONE result", async () => {
		vi.mocked(matchAthlete).mockResolvedValue({
			tier: "NONE",
			hasPriorEnrollment: false,
			alreadyEnrolledThisSeason: false,
		});

		const { result } = renderHook(() => useAthleteMatchCheck(baseInput));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(500);
		});

		expect(matchAthlete).toHaveBeenCalledOnce();
		expect(result.current).toBeNull();
	});
});
