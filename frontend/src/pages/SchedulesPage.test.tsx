import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ActivityResponse } from "@/api/client";
import { SchedulesPage } from "./SchedulesPage";

const mocks = vi.hoisted(() => ({
	mockUsePublicActivities: vi.fn(),
	mockUseSchedulesContent: vi.fn(),
}));

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2025/2026", loading: false }),
}));

vi.mock("../hooks/usePublicActivities", () => ({
	usePublicActivities: mocks.mockUsePublicActivities,
}));

vi.mock("@/hooks/useSchedulesContent", () => ({
	useSchedulesContent: mocks.mockUseSchedulesContent,
}));

function renderPage(path = "/horarios") {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<SchedulesPage />
		</MemoryRouter>,
	);
}

function activity(overrides: Partial<ActivityResponse>): ActivityResponse {
	return {
		id: overrides.id ?? "id",
		sport: "Futsal",
		level: "Iniciados",
		season: "2025/2026",
		schedule: [{ weekday: "MONDAY", startTime: "18:00", endTime: "19:00" }],
		coach: null,
		price: 25,
		location: "Pavilhão",
		program: "Regular",
		birthYears: [2015],
		schoolYears: [],
		startDate: null,
		note: null,
		insuranceFee: null,
		annualEnrollmentFee: null,
		...overrides,
	};
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("SchedulesPage info block", () => {
	it("renders discount rows, grouped fee rows, and free-text items", () => {
		mocks.mockUsePublicActivities.mockReturnValue({
			activities: [
				activity({ id: "1", sport: "Futsal", insuranceFee: 10, annualEnrollmentFee: 20 }),
				activity({ id: "2", sport: "Voleibol", insuranceFee: 15, annualEnrollmentFee: 15 }),
			],
			loading: false,
		});
		mocks.mockUseSchedulesContent.mockReturnValue({
			content: {
				siblingDiscount: 20,
				multiActivityDiscount: 20,
				infoItems: ["Nota de teste sobre bebés."],
			},
			loading: false,
		});

		renderPage();

		expect(screen.getByText("Desconto de 20% para irmãos.")).toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent(
			"Desconto de 20% para atletas inscritos em mais do que uma atividade.",
		);
		expect(screen.getByText("Taxa de inscrição (Futsal, Voleibol): 30€/ano.")).toBeInTheDocument();
		expect(screen.getByText("Nota de teste sobre bebés.")).toBeInTheDocument();
	});

	it("omits a discount row when its percentage is 0", () => {
		mocks.mockUsePublicActivities.mockReturnValue({
			activities: [activity({ sport: "Xadrez" })],
			loading: false,
		});
		mocks.mockUseSchedulesContent.mockReturnValue({
			content: { siblingDiscount: 0, multiActivityDiscount: 20, infoItems: [] },
			loading: false,
		});

		renderPage();

		expect(screen.queryByText(/irmãos/)).not.toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent(
			"Desconto de 20% para atletas inscritos em mais do que uma atividade.",
		);
	});

	it("renders no fee row when all activities have zero combined fee", () => {
		mocks.mockUsePublicActivities.mockReturnValue({
			activities: [activity({ sport: "Xadrez" })],
			loading: false,
		});
		mocks.mockUseSchedulesContent.mockReturnValue({
			content: { siblingDiscount: 0, multiActivityDiscount: 0, infoItems: [] },
			loading: false,
		});

		renderPage();

		expect(screen.queryByText(/Taxa de inscrição/)).not.toBeInTheDocument();
	});

	it("opens filtered to the sport named in the link", () => {
		mocks.mockUsePublicActivities.mockReturnValue({
			activities: [
				activity({ id: "f", sport: "Futsal" }),
				activity({ id: "x", sport: "Xadrez", level: "Iniciação" }),
			],
			loading: false,
		});
		mocks.mockUseSchedulesContent.mockReturnValue({
			content: { siblingDiscount: 0, multiActivityDiscount: 0, infoItems: [] },
			loading: false,
		});

		renderPage("/horarios?modalidade=Xadrez");

		expect(screen.getAllByRole("article")).toHaveLength(1);
		expect(screen.getByRole("heading", { name: "Iniciação" })).toBeInTheDocument();
	});
});

describe("SchedulesPage sport groups", () => {
	it("shows one heading per sport even when the API interleaves them", () => {
		mocks.mockUsePublicActivities.mockReturnValue({
			activities: [
				activity({ id: "1", sport: "Futsal", level: "Petizes", birthYears: [2021] }),
				activity({ id: "2", sport: "Ginástica", level: "1º CEB", birthYears: [2018] }),
				activity({ id: "3", sport: "Futsal", level: "Juniores", birthYears: [2008] }),
			],
			loading: false,
		});
		mocks.mockUseSchedulesContent.mockReturnValue({
			content: { siblingDiscount: 0, multiActivityDiscount: 0, infoItems: [] },
			loading: false,
		});

		renderPage();

		const groups = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
		expect(groups.filter((g) => g === "Futsal")).toHaveLength(1);
		expect(groups.filter((g) => g === "Ginástica")).toHaveLength(1);
	});
});

describe("SchedulesPage season start band", () => {
	function withStart(startDate: string) {
		mocks.mockUsePublicActivities.mockReturnValue({
			activities: [activity({ id: "1", startDate })],
			loading: false,
		});
		mocks.mockUseSchedulesContent.mockReturnValue({
			content: { siblingDiscount: 0, multiActivityDiscount: 0, infoItems: [] },
			loading: false,
		});
		renderPage();
	}

	it("announces the start while the first training is still ahead", () => {
		withStart("2999-09-01");
		expect(screen.getByText("A época começa em setembro")).toBeInTheDocument();
	});

	it("drops the announcement once the season has started", () => {
		withStart("2000-09-01");
		expect(screen.queryByText("A época começa em setembro")).not.toBeInTheDocument();
	});
});
