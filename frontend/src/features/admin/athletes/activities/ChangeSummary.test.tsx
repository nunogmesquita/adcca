import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ChangeSummary, Lines } from "./ChangeSummary";
import { MonthlyFeeChange } from "./MonthlyFeeChange";

afterEach(cleanup);

describe("ChangeSummary", () => {
	it("pairs each thing that changes with what happens to it", () => {
		render(
			<ChangeSummary
				rows={[
					{ label: "Mensalidade", value: "25,00 €" },
					{ label: "Equipas", value: <Lines items={["Entra em A", "Sai de B"]} /> },
				]}
			/>,
		);

		expect(screen.getByRole("region", { name: "O que muda" })).toBeInTheDocument();
		expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
			"Mensalidade",
			"Equipas",
		]);
		expect(screen.getByText("Sai de B")).toHaveClass("block");
	});
});

describe("MonthlyFeeChange", () => {
	const show = (before: number, after: number, notes?: string[]) =>
		render(
			<p>
				<MonthlyFeeChange before={before} after={after} notes={notes} />
			</p>,
		).container.textContent?.replace(/\s/g, " ");

	it("shows the fee before and after, with a name for the arrow", () => {
		expect(show(25, 45, ["a partir da fatura de janeiro"])).toBe(
			"25,00 € → 45,00 €, a partir da fatura de janeiro",
		);
		expect(screen.getByRole("img", { name: "passa para" })).toBeInTheDocument();
	});

	it("shows one amount when it stays or starts", () => {
		expect(show(25, 25, ["sem alteração"])).toBe("25,00 €, sem alteração");
		cleanup();
		expect(show(0, 25)).toBe("25,00 €");
	});

	it("says so when there is nothing to pay", () => {
		expect(show(25, 0, ["a partir da fatura de janeiro"])).toBe(
			"Deixa de ser cobrada, a partir da fatura de janeiro",
		);
		cleanup();
		expect(show(0, 0)).toBe("Sem mensalidade");
	});
});
