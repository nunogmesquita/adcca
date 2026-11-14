import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChangePreview } from "@/api/client";
import { ChangePreviewPanel } from "./ChangePreviewPanel";

afterEach(cleanup);

const preview: ChangePreview = {
	monthlyBefore: 30,
	monthlyAfter: 25,
	joinMonthPercentage: 50,
	joinStartDate: "2026-11-15",
	enrollmentFeeIncrease: 0,
	insuranceIncrease: 0,
	initialFeesWaived: false,
	discounts: [],
	waitlisted: [],
};

describe("ChangePreviewPanel", () => {
	it("shows the new monthly fee, this month's share and the enrolment fee", () => {
		render(
			<ChangePreviewPanel
				preview={preview}
				hasRemovals
				cancelAnyway={false}
				onCancelAnywayChange={vi.fn()}
			/>,
		);

		expect(screen.getByText(/25,00 € em vez de 30,00 €/)).toBeInTheDocument();
		expect(screen.getByText("Metade do mês (entra entre os dias 10 e 20)")).toBeInTheDocument();
		expect(screen.getByText("Já paga")).toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
	});

	it("keeps the old activity when the new one is full, unless the parent ticks the box", () => {
		const onChange = vi.fn();
		render(
			<ChangePreviewPanel
				preview={{ ...preview, waitlisted: ["Voleibol Minis"] }}
				hasRemovals
				cancelAnyway={false}
				onCancelAnywayChange={onChange}
			/>,
		);

		expect(
			screen.getByText("Voleibol Minis está cheia. Fica em lista de espera."),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("checkbox"));
		expect(onChange).toHaveBeenCalledWith(true);
	});

	it("names the discounts in the price, and a 100% discount waives insurance and enrolment fee", () => {
		render(
			<ChangePreviewPanel
				preview={{
					...preview,
					monthlyBefore: 0,
					monthlyAfter: 0,
					enrollmentFeeIncrease: 0,
					initialFeesWaived: true,
					discounts: [{ label: "Desconto Filho de Treinador", percentage: 100 }],
				}}
				hasRemovals={false}
				cancelAnyway={false}
				onCancelAnywayChange={vi.fn()}
			/>,
		);

		expect(screen.getAllByText("Isento (Desconto Filho de Treinador de 100%)")).toHaveLength(2);
		expect(screen.getByText("Já com Desconto Filho de Treinador de 100%.")).toBeInTheDocument();
	});
});
