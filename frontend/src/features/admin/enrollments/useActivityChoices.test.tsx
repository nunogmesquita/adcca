import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SelectionEntry } from "./enrollmentValues";
import { useActivityChoices } from "./useActivityChoices";

const api = vi.hoisted(() => ({ fetchLevelsBySport: vi.fn(), fetchSports: vi.fn() }));
const failure = vi.hoisted(() => ({ reportRequestFailure: vi.fn() }));
vi.mock("@/api/activities", () => api);
vi.mock("@/components/ui/ErrorToast", () => failure);
vi.mock("@/hooks/useActivityGroups", () => ({
	useActivityGroups: () => ({
		activities: [
			{ sport: "Futsal", level: "Petizes", birthYears: [2018], schoolYears: [] },
			{ sport: "Futsal", level: "Traquinas", birthYears: [2016], schoolYears: [] },
			{ sport: "Xadrez", level: "Iniciação", birthYears: [], schoolYears: ["ANO_9"] },
		],
	}),
}));

const pick = (sport: string, level = ""): SelectionEntry => ({ id: sport, sport, level });
const nobody = { birthDate: "", schoolYear: "" };
const bornIn2016 = { birthDate: "2016-03-04", schoolYear: "" };

afterEach(cleanup);
beforeEach(() => {
	vi.clearAllMocks();
	api.fetchSports.mockResolvedValue(["Futsal", "Xadrez"]);
	api.fetchLevelsBySport.mockImplementation(async (sport: string) =>
		sport === "Futsal" ? ["Petizes", "Traquinas"] : ["Iniciação"],
	);
});

describe("useActivityChoices", () => {
	it("offers everything while the birth date is not known", async () => {
		const { result } = renderHook(() => useActivityChoices(nobody, [pick("Futsal")]));

		await waitFor(() => expect(result.current.sports).toEqual(["Futsal", "Xadrez"]));
		expect(result.current.levelsBySport).toEqual({ Futsal: ["Petizes", "Traquinas"] });
	});

	it("offers only what the athlete may join once it is", async () => {
		const { result } = renderHook(() => useActivityChoices(bornIn2016, [pick("Futsal")]));

		await waitFor(() => expect(result.current.sports).toEqual(["Futsal"]));
		expect(result.current.levelsBySport).toEqual({ Futsal: ["Traquinas"] });
	});

	it("keeps what is already saved, even when it is not open to the athlete", async () => {
		const saved = [pick("Futsal", "Petizes"), pick("Xadrez", "Iniciação")];
		const { result } = renderHook(() =>
			useActivityChoices(bornIn2016, [pick("Futsal", "Petizes")], saved),
		);

		await waitFor(() => expect(result.current.sports).toEqual(["Futsal", "Xadrez"]));
		expect(result.current.levelsBySport).toEqual({ Futsal: ["Petizes", "Traquinas"] });
	});

	it("asks for the levels of each sport once, and again when that failed", async () => {
		api.fetchLevelsBySport.mockRejectedValueOnce(new Error("offline"));
		const { rerender } = renderHook(
			(picked: SelectionEntry[]) => useActivityChoices(nobody, picked),
			{
				initialProps: [pick("Futsal")],
			},
		);
		await waitFor(() => expect(failure.reportRequestFailure).toHaveBeenCalled());

		rerender([pick("Futsal"), pick("Xadrez")]);
		await waitFor(() => expect(api.fetchLevelsBySport).toHaveBeenCalledTimes(3));
		rerender([pick("Xadrez")]);
		rerender([pick("Xadrez"), pick("Futsal")]);

		expect(api.fetchLevelsBySport.mock.calls.flat()).toEqual(["Futsal", "Futsal", "Xadrez"]);
	});
});
