import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { newSiblingDraft } from "../siblingDrafts";
import { FeriasSiblingsEditor } from "./FeriasSiblingsEditor";

const api = vi.hoisted(() => ({ matchAthlete: vi.fn() }));
vi.mock("@/api/client", () => api);

const edition = {
	id: "e1",
	startDate: "2026-12-21",
	endDate: "2026-12-23",
	pricePerDayNonAthlete: 20,
	pricePerDayAthlete: 10,
	siblingDiscountPercent: null,
	educatorDiscountPercent: null,
	holidays: [],
	dailyPrograms: [],
} as unknown as FeriasDesportivasEdition;

const sibling = {
	...newSiblingDraft(["2026-12-21"]),
	childName: "Ana",
	childBirthDate: "2017-04-04",
	childNif: "123456789",
};

function show(setSiblings = vi.fn()) {
	render(
		<FeriasSiblingsEditor
			edition={edition}
			siblings={[sibling]}
			setSiblings={setSiblings}
			defaultDays={[]}
			repeated={new Set()}
		/>,
	);
	return setSiblings;
}

// The athlete check is debounced: a fake clock, so a busy machine cannot outlast the wait.
beforeEach(() => {
	vi.useFakeTimers();
	api.matchAthlete.mockReset();
});

afterEach(() => {
	vi.useRealTimers();
});

/** Lets the debounced check run and its answer reach the screen. */
const settleCheck = () => act(() => vi.advanceTimersByTimeAsync(500));

describe("FeriasSiblingsEditor", () => {
	it("shows the athlete rate for a sibling the club knows as an athlete", async () => {
		// Given the athlete check matches the sibling's NIF and birth date
		api.matchAthlete.mockResolvedValue({ tier: "CONFIDENT" });

		// When the editor shows them
		const setSiblings = show();
		await settleCheck();

		// Then the price is the athlete one, as the server will charge, and the draft knows it
		expect(screen.getByText("É atleta da ADCCA: fica com o preço de atleta.")).toBeVisible();
		expect(screen.getByText("Preço: 10,00 €")).toBeVisible();
		expect(setSiblings).toHaveBeenCalledWith([{ ...sibling, isAdccaAthlete: true }]);
	});

	it("shows the usual rate for anyone else", async () => {
		// Given no athlete matches
		api.matchAthlete.mockResolvedValue({ tier: "NONE" });

		// When / Then
		show();
		await settleCheck();
		expect(api.matchAthlete).toHaveBeenCalled();
		expect(screen.getByText("Preço: 20,00 €")).toBeVisible();
		expect(screen.queryByText(/É atleta da ADCCA/)).toBeNull();
	});
});
