import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActivityResponse } from "@/api/client";
import { ActivityFinder } from "./ActivityFinder";

const mocks = vi.hoisted(() => ({ usePublicActivities: vi.fn() }));

vi.mock("@/hooks/usePublicActivities", () => ({ usePublicActivities: mocks.usePublicActivities }));
vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2027/2028", endDate: null, loading: false }),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function activity(id: string, sport: string, birthYears: number[]): ActivityResponse {
	return {
		id,
		sport,
		level: "Formação",
		season: "2027/2028",
		schedule: [{ weekday: "MONDAY", startTime: "18:00", endTime: "19:00" }],
		coach: null,
		price: 25,
		location: "Pavilhão",
		program: "Regular",
		birthYears,
		schoolYears: [],
		startDate: null,
		note: null,
		insuranceFee: null,
		annualEnrollmentFee: null,
	};
}

function renderFinder(state: {
	activities: ActivityResponse[];
	loading?: boolean;
	error?: string | null;
}) {
	mocks.usePublicActivities.mockReturnValue({ loading: false, error: null, ...state });
	return render(
		<MemoryRouter>
			<ActivityFinder />
		</MemoryRouter>,
	);
}

describe("ActivityFinder", () => {
	it("shows the activities for the chosen birth year, each with an enrol link", async () => {
		const user = userEvent.setup();
		renderFinder({
			activities: [activity("f", "Futsal", [2016, 2017]), activity("x", "Xadrez", [2012])],
		});

		expect(screen.getByText(/Escolha um ano/)).toBeInTheDocument();

		await user.click(screen.getByText("2016"));

		const results = screen.getByRole("list", { name: "1 atividade para nascidos em 2016" });
		expect(within(results).getAllByRole("article")).toHaveLength(1);
		expect(screen.getByText("1 atividade para nascidos em 2016")).toBeInTheDocument();
		expect(within(results).getByRole("link", { name: /Inscrever em Futsal/ })).toHaveAttribute(
			"href",
			"/inscricoes?modalidade=Futsal&escalao=Forma%C3%A7%C3%A3o",
		);
	});

	it("says the season's schedules are being prepared when there are none yet", () => {
		renderFinder({ activities: [] });

		expect(
			screen.getByText("Os horários de 2027/2028 estão a ser preparados."),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toMatch(
			/^https:\/\/wa\.me\/351915448873\?text=/,
		);
		expect(screen.queryByRole("radio")).toBeNull();
	});

	it("says the schedules could not be loaded when the request fails", () => {
		renderFinder({ activities: [], error: "Network error" });

		expect(screen.getByText(/Não conseguimos carregar os horários/)).toBeInTheDocument();
	});
});
