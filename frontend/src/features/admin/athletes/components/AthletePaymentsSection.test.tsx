import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	clearAthleteFeeOverride,
	fetchAthletePayments,
	setAthleteFeeOverride,
} from "@/api/athletes";
import { setEnrollmentFeeOverride } from "@/api/enrollments";
import type { AthletePaymentOverview } from "@/api/payments";
import { AthletePaymentsSection } from "./AthletePaymentsSection";

vi.mock("@/api/athletes", () => ({
	fetchAthletePayments: vi.fn(),
	setAthleteFeeOverride: vi.fn(),
	clearAthleteFeeOverride: vi.fn(),
}));
vi.mock("@/api/enrollments", () => ({
	setEnrollmentFeeOverride: vi.fn(),
	clearEnrollmentFeeOverride: vi.fn(),
}));

const overview: AthletePaymentOverview = {
	athleteId: "a1",
	athleteName: "Ana Sousa",
	totalMonthlyFee: 28,
	athleteFeeOverride: null,
	enrollments: [
		{
			enrollmentId: "e1",
			sport: "Futsal",
			level: "Benjamins",
			activityId: "act-1",
			feeBreakdown: {
				basePrice: 28,
				discounts: [],
				totalMonthlyFee: 28,
				isOverridden: false,
				overrideNote: null,
			},
		},
	],
};
const fixed: AthletePaymentOverview = {
	...overview,
	totalMonthlyFee: 15,
	athleteFeeOverride: { amount: 15, note: "Acordo" },
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.mocked(fetchAthletePayments).mockResolvedValue(overview);
});

const dialogButton = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("AthletePaymentsSection", () => {
	it("fixes the athlete's fee, with the reason", async () => {
		vi.mocked(setAthleteFeeOverride).mockResolvedValue(fixed);
		render(<AthletePaymentsSection athleteId="a1" />);
		await userEvent.click(await screen.findByRole("button", { name: "Fixar" }));
		await dialogButton("Confirmar");
		expect(screen.getByRole("alert")).toHaveTextContent("Introduza um valor válido");
		await userEvent.type(screen.getByLabelText("Valor mensal (EUR)"), "15");
		await userEvent.type(screen.getByRole("textbox"), "Acordo");
		await dialogButton("Confirmar");

		expect(await screen.findByText("Nota: Acordo")).toBeInTheDocument();
		expect(setAthleteFeeOverride).toHaveBeenCalledWith("a1", 15, "Acordo");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("keeps the page, and the form, when the fee can't be fixed", async () => {
		vi.mocked(setEnrollmentFeeOverride).mockRejectedValue(new Error("A inscrição foi cancelada."));
		render(<AthletePaymentsSection athleteId="a1" />);
		await userEvent.click(await screen.findByRole("button", { name: /Futsal — Benjamins/ }));
		await userEvent.click(screen.getByRole("button", { name: "Fixar valor" }));
		expect(screen.getByRole("dialog")).toHaveAccessibleName(
			"Fixar mensalidade — Futsal (Benjamins)",
		);
		await userEvent.type(screen.getByLabelText("Valor mensal (EUR)"), "20");
		await dialogButton("Confirmar");

		expect(await screen.findByRole("alert")).toHaveTextContent("A inscrição foi cancelada.");
		expect(screen.getByLabelText("Valor mensal (EUR)")).toHaveValue(20);
	});

	it("lets a fixed fee be worked out again", async () => {
		vi.mocked(fetchAthletePayments).mockResolvedValue(fixed);
		vi.mocked(clearAthleteFeeOverride).mockResolvedValue(overview);
		render(<AthletePaymentsSection athleteId="a1" />);
		await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
		await dialogButton("Remover override");

		expect(await screen.findByRole("button", { name: "Fixar" })).toBeInTheDocument();
		expect(clearAthleteFeeOverride).toHaveBeenCalledWith("a1");
	});
});
