import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { priceDays } from "../feriasPricing";
import { FeriasPriceLines } from "./FeriasPriceLines";

afterEach(cleanup);

const week = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];
const open = [...week, "2026-12-21", "2026-12-22"];

/** The lines as shown, with the euro sign's space made an ordinary one. */
function lines(
	selected: string[],
	edition: number | null = null,
	discount: number | null = null,
): string[] {
	const pricing = priceDays(open, selected, { day: 12, week: 45, edition }, discount);
	const { container } = render(<FeriasPriceLines pricing={pricing} />);
	return [...container.children].map((line) =>
		[...line.children].map((c) => c.textContent?.replace(/\s/g, " ")).join(": "),
	);
}

describe("FeriasPriceLines", () => {
	it("adds up full weeks and single days", () => {
		expect(lines([...week, "2026-12-21"])).toEqual([
			"1 semana(s) completa(s): 45,00 €",
			"1 dia(s) avulso(s): 12,00 €",
		]);
	});

	it("shows one line when the whole edition has its own, lower price", () => {
		expect(lines(open, 60)).toEqual(["Edição completa: 60,00 €"]);
	});

	it("shows prices before the discount, which has a line of its own", () => {
		expect(lines(open, 60, 10)).toEqual(["Edição completa: 60,00 €"]);
		expect(lines(week, null, 10)).toEqual(["1 semana(s) completa(s): 45,00 €"]);
	});
});
