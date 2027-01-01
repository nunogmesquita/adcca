import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	clearAthleteFeeOverride,
	fetchAthletePayments,
	setAthleteFeeOverride,
} from "@/api/athletes";
import { clearEnrollmentFeeOverride, setEnrollmentFeeOverride } from "@/api/enrollments";
import type { AthletePaymentOverview, EnrollmentPayment } from "@/api/payments";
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

const benjamins: EnrollmentPayment = {
	enrollmentId: "e1",
	season: "2026/2027",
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
};
const overview: AthletePaymentOverview = {
	athleteId: "a1",
	athleteName: "Ana Sousa",
	season: "2026/2027",
	totalMonthlyFee: 28,
	athleteFeeOverride: null,
	enrollments: [benjamins],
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
	it("shows the season's total over its activities", async () => {
		render(<AthletePaymentsSection athleteId="a1" />);

		expect(await screen.findByText("Total mensal")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Futsal — Benjamins/ })).toBeInTheDocument();
		expect(screen.queryByRole("heading")).not.toBeInTheDocument();
	});

	it("lists a later season's activities apart, and says which season the total is for", async () => {
		const infantis = {
			...benjamins,
			enrollmentId: "e2",
			season: "2027/2028",
			level: "Infantis",
		};
		vi.mocked(fetchAthletePayments).mockResolvedValue({
			...overview,
			enrollments: [benjamins, infantis],
		});
		vi.mocked(setEnrollmentFeeOverride).mockResolvedValue(overview);
		render(<AthletePaymentsSection athleteId="a1" />);

		expect(await screen.findByText("Total mensal em 2026/2027")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Época 2026/2027" })).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Época 2027/2028" })).toBeInTheDocument();
		// Its fee can already be fixed.
		await userEvent.click(screen.getByRole("button", { name: /Futsal — Infantis/ }));
		await userEvent.click(screen.getByRole("button", { name: "Fixar valor" }));
		await userEvent.type(screen.getByLabelText("Valor mensal (EUR)"), "20");
		await dialogButton("Confirmar");
		expect(setEnrollmentFeeOverride).toHaveBeenCalledWith("e2", 20, undefined);
	});

	it("says when there is nothing to pay this season", async () => {
		vi.mocked(fetchAthletePayments).mockResolvedValue({
			...overview,
			enrollments: [],
			totalMonthlyFee: 0,
		});
		render(<AthletePaymentsSection athleteId="a1" />);

		expect(await screen.findByText("Sem inscrições ativas nesta época.")).toBeInTheDocument();
	});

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

	it("says an activity's fee is fixed, with the reason, and lets it be worked out again", async () => {
		const fixedActivity: EnrollmentPayment = {
			...benjamins,
			feeBreakdown: {
				...benjamins.feeBreakdown,
				totalMonthlyFee: 12,
				isOverridden: true,
				overrideNote: "Acordo",
			},
		};
		vi.mocked(fetchAthletePayments).mockResolvedValue({
			...overview,
			totalMonthlyFee: 12,
			enrollments: [fixedActivity],
		});
		vi.mocked(clearEnrollmentFeeOverride).mockResolvedValue(overview);
		render(<AthletePaymentsSection athleteId="a1" />);

		const activity = await screen.findByRole("button", { name: /Futsal — Benjamins/ });
		expect(activity).toHaveTextContent("Valor fixado");
		await userEvent.click(activity);
		expect(screen.getByText("Nota: Acordo")).toBeInTheDocument();
		await dialogButton("Editar valor fixado");
		expect(screen.getByLabelText("Valor mensal (EUR)")).toHaveValue(12);
		expect(screen.getByRole("textbox")).toHaveValue("Acordo");
		await dialogButton("Remover override");

		expect(await screen.findByRole("button", { name: "Fixar valor" })).toBeInTheDocument();
		expect(clearEnrollmentFeeOverride).toHaveBeenCalledWith("e1");
		expect(activity).not.toHaveTextContent("Valor fixado");
	});
});
