// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { matchAthlete } from "@/api/client";
import { useAthleteMatchCheck } from "./useAthleteMatchCheck";

vi.mock("@/api/client", () => ({
	matchAthlete: vi.fn(),
}));

const baseInput = {
	name: "João Silva",
	birthDate: "2015-03-10",
	nif: "",
	cc: "",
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

	it("does not call the API with a valid NIF but no birth date", () => {
		renderHook(() => useAthleteMatchCheck({ ...baseInput, birthDate: "", nif: "123456789" }));
		vi.advanceTimersByTime(1000);
		expect(matchAthlete).not.toHaveBeenCalled();
	});

	it("leaves an empty name out of the request", async () => {
		vi.mocked(matchAthlete).mockResolvedValue({
			tier: "NONE",
			hasPriorEnrollment: false,
			alreadyEnrolledThisSeason: false,
		});
		renderHook(() => useAthleteMatchCheck({ ...baseInput, name: "", nif: "123456789" }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(500);
		});
		expect(matchAthlete).toHaveBeenCalledWith(
			{ name: undefined, birthDate: "2015-03-10", nif: "123456789", cc: undefined },
			expect.anything(),
		);
	});

	it("does not call the API when disabled", () => {
		renderHook(() => useAthleteMatchCheck(baseInput, false));
		vi.advanceTimersByTime(1000);
		expect(matchAthlete).not.toHaveBeenCalled();
	});

	it("debounces then returns a confident match", async () => {
		vi.mocked(matchAthlete).mockResolvedValue({
			tier: "CONFIDENT",
			hasPriorEnrollment: true,
			alreadyEnrolledThisSeason: false,
		});

		const { result } = renderHook(() => useAthleteMatchCheck(baseInput));

		expect(matchAthlete).not.toHaveBeenCalled();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(500);
		});

		expect(matchAthlete).toHaveBeenCalledOnce();
		expect(result.current?.tier).toBe("CONFIDENT");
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
