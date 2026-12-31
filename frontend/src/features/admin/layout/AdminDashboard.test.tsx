import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActiveSeasonProvider } from "@/contexts/ActiveSeasonContext";
import { t } from "@/i18n";
import { AdminDashboard } from "./AdminDashboard";

const api = vi.hoisted(() => ({
	seasonName: vi.fn(),
	enrollments: vi.fn(),
	activities: vi.fn(),
	notifications: vi.fn(),
	financial: vi.fn(),
	athletes: vi.fn(),
	coaches: vi.fn(),
}));

vi.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { name: "Ana Silva" } }) }));
vi.mock("@/api/seasons", () => ({ fetchActiveSeasonName: () => api.seasonName() }));
vi.mock("@/api/activities", () => ({
	fetchAdminActivities: () => api.activities(),
}));
vi.mock("@/api/enrollments", () => ({
	fetchAdminEnrollments: () => api.enrollments(),
}));
vi.mock("@/api/adminNotifications", () => ({ fetchAdminNotifications: () => api.notifications() }));
vi.mock("@/api/dashboard", () => ({ fetchFinancialDashboard: () => api.financial() }));
vi.mock("@/api/athletes", () => ({ fetchAthletes: () => api.athletes() }));
vi.mock("@/api/coaches", () => ({ fetchCoaches: () => api.coaches() }));

const today = new Date();
const WEEKDAY = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][
	today.getDay()
];
const empty = { total: 0, items: [] };

beforeEach(() => {
	api.seasonName.mockResolvedValue("2026/2027");
	api.enrollments.mockResolvedValue([
		{
			id: "e1",
			athlete: { id: "ana", gender: "F" },
			createdAt: today.toISOString(),
			selections: [{ enrollmentId: "s1", sport: "Futsal", level: "Benjamins", status: "ACTIVE" }],
		},
	]);
	api.activities.mockResolvedValue([
		{
			id: "act",
			sport: "Futsal",
			level: "Benjamins",
			location: "Pavilhão",
			coach: null,
			schedule: [{ weekday: WEEKDAY, startTime: "18:15", endTime: "19:15" }],
			maxAthletes: 10,
			enrolledAthleteCount: 10,
			waitlistedAthleteCount: 2,
		},
	]);
	api.notifications.mockResolvedValue({
		badgeCount: 0,
		duplicates: empty,
		ccExpiry: empty,
		teamCcExpiry: empty,
		waitlist: empty,
		cancelledToSettle: empty,
		parentArchived: empty,
		kitsAbovePrice: empty,
	});
	api.financial.mockResolvedValue({
		revenueThisMonth: 56,
		outstandingDebt: 935,
		paymentRate: { paid: 32, overdue: 50, pending: 18, total: 100 },
		topDebtors: [{ parentId: "p1", parentName: "Manuel Pereira", amountOwed: 180 }],
	});
	api.athletes.mockResolvedValue([]);
	api.coaches.mockResolvedValue([]);
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function show() {
	render(
		<MemoryRouter>
			<ActiveSeasonProvider>
				<AdminDashboard />
			</ActiveSeasonProvider>
		</MemoryRouter>,
	);
}

const region = (key: string) => screen.findByRole("region", { name: t(key as never) });

describe("AdminDashboard", () => {
	it("shows the day's sessions, flagging one without a coach", async () => {
		// When
		show();

		// Then
		const today = await region("admin.dashboard.today.title");
		expect(await within(today).findByText("18:15")).toBeInTheDocument();
		expect(within(today).getByText(t("admin.dashboard.today.noCoach"))).toBeInTheDocument();
	});

	it("counts every athlete, including those without an enrollment", async () => {
		// Given: two athletes, neither enrolled (the enrollments list is separate)
		api.athletes.mockResolvedValue([
			{ id: "a1", name: "Rui Costa", birthDate: "2012-01-01", gender: "M" },
			{ id: "a2", name: "Ana Costa", birthDate: "2013-01-01", gender: "F" },
		]);

		// When
		show();

		// Then
		expect(
			await screen.findByText(
				t("admin.dashboard.numbers.athletesDetail", { boys: "1", girls: "1" }),
			),
		).toBeInTheDocument();
	});

	it("opens Atletas from the number of activities and from their split by sport", async () => {
		// When
		show();

		// Then
		const bySport = await region("admin.dashboard.bySport.title");
		const enrollments = screen.getByText(t("admin.dashboard.numbers.enrollments")).closest("a");
		expect(enrollments).toHaveAttribute("href", "/admin/atletas");
		expect(
			within(bySport).getByRole("link", { name: t("admin.dashboard.attention.seeAll") }),
		).toHaveAttribute("href", "/admin/atletas");
	});

	it("names the active season in the title", async () => {
		// When
		show();

		// Then
		expect(
			await screen.findByRole("heading", { level: 1, name: "Início - Época 2026/2027" }),
		).toBeInTheDocument();
	});

	it("lists what needs attention", async () => {
		// When
		show();

		// Then
		const attention = await region("admin.dashboard.attention.title");
		expect(
			await within(attention).findByText(t("admin.dashboard.attention.noCoach")),
		).toBeInTheDocument();
	});

	it("shows money owed and the largest debtors", async () => {
		// When
		show();

		// Then
		const debtors = await region("admin.dashboard.debtors.title");
		expect(await within(debtors).findByText("Manuel Pereira")).toBeInTheDocument();
		expect(await screen.findByText(t("admin.dashboard.numbers.debtPaid", { percent: "32" })));
	});

	it("keeps the other panels working when one source fails", async () => {
		// Given
		api.financial.mockRejectedValue(new Error("500"));

		// When
		show();

		// Then
		const debtors = await region("admin.dashboard.debtors.title");
		expect(await within(debtors).findByText(t("common.panel.loadError"))).toBeInTheDocument();
		const today = await region("admin.dashboard.today.title");
		expect(await within(today).findByText("18:15")).toBeInTheDocument();
	});

	it("explains that there is no active season instead of loading season data", async () => {
		// Given
		api.seasonName.mockResolvedValue(null);

		// When
		show();

		// Then
		await screen.findByRole("heading", { level: 1 });
		await vi.waitFor(() => expect(api.seasonName).toHaveBeenCalled());
		expect(api.enrollments).not.toHaveBeenCalled();
		expect(api.activities).not.toHaveBeenCalled();
	});
});
