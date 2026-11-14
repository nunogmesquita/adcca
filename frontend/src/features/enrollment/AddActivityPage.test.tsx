import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
	type ActivityGroupResponse,
	fetchActivities,
	fetchAthleteActiveSports,
	fetchAthleteRenewalData,
	submitAddActivity,
} from "@/api/client";
import { AddActivityPage } from "./AddActivityPage";

beforeAll(() => {
	Element.prototype.scrollIntoView = vi.fn();
});

vi.mock("@/api/client", () => ({
	fetchAthleteRenewalData: vi.fn(),
	fetchAthleteActiveSports: vi.fn(),
	fetchActivities: vi.fn(),
	fetchSchedulesContent: vi
		.fn()
		.mockResolvedValue({ siblingDiscount: 10, multiActivityDiscount: 10, infoItems: [] }),
	SCHEDULES_CONTENT_FALLBACK: { siblingDiscount: 0, multiActivityDiscount: 0, infoItems: [] },
	fetchActiveSeason: vi.fn().mockResolvedValue({ name: "2026/2027" }),
	submitAddActivity: vi.fn(),
	fetchChangePreview: vi.fn().mockResolvedValue({
		monthlyBefore: 30,
		monthlyAfter: 25,
		joinMonthPercentage: 100,
		joinStartDate: "2026-11-02",
		enrollmentFeeIncrease: 0,
		insuranceIncrease: 0,
		initialFeesWaived: false,
		discounts: [],
		waitlisted: [],
	}),
}));

vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: vi.fn(() => "verified-token"),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function activity(sport: string, level: string): ActivityGroupResponse {
	return {
		sport,
		level,
		program: "Regular",
		price: 25,
		location: "Pavilhão",
		birthYears: [2017],
		schoolYears: ["ANO_2"],
		scheduleOptions: [{ slots: [{ weekday: "MONDAY", startTime: "18:00", endTime: "19:00" }] }],
		note: null,
	};
}

function setup() {
	vi.mocked(fetchAthleteRenewalData).mockResolvedValue({
		id: "a1",
		name: "João Silva",
		birthDate: "2017-05-15",
		gender: "M",
		schoolYear: "ANO_2",
	} as never);
	vi.mocked(fetchAthleteActiveSports).mockResolvedValue([
		{ sport: "Futsal", level: "BENJAMINS", status: "ACTIVE", waitlistRank: null },
	] as never);
	vi.mocked(fetchActivities).mockResolvedValue([
		activity("Futsal", "BENJAMINS"),
		activity("Voleibol", "INFANTIS"),
	]);
	vi.mocked(submitAddActivity).mockResolvedValue({
		enrollments: [],
		whatsappLinks: [],
		calendarLinks: [],
	} as never);
	render(
		<MemoryRouter initialEntries={["/inscricoes/adicionar/a1"]}>
			<Routes>
				<Route path="/inscricoes/adicionar/:id" element={<AddActivityPage />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("AddActivityPage", () => {
	it("swaps one activity for another in a single submission, and says issued payment notes stay", async () => {
		setup();

		await userEvent.click(await screen.findByRole("button", { name: /Futsal/ }));
		await userEvent.click(screen.getByRole("button", { name: /Voleibol/ }));
		await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

		expect(screen.getByText("Atividades a adicionar")).toBeInTheDocument();
		expect(screen.getByText("Atividades a remover")).toBeInTheDocument();
		expect(screen.getByText(/notas de pagamento já emitidas mantêm-se/)).toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));

		await waitFor(() =>
			expect(submitAddActivity).toHaveBeenCalledWith(
				{
					athleteId: "a1",
					selections: [{ sport: "Voleibol", level: "INFANTIS" }],
					removals: [{ sport: "Futsal", level: "BENJAMINS" }],
					cancelRemovalsIfWaitlisted: false,
				},
				"verified-token",
			),
		);
	});

	it("shows no billing notice when nothing is removed", async () => {
		setup();

		await userEvent.click(await screen.findByRole("button", { name: /Voleibol/ }));
		await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

		expect(screen.queryByText(/notas de pagamento/)).toBeNull();
	});
});
