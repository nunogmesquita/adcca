import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchSeasons } from "@/api/seasons";
import { type AssociationSettings, fetchSettings, updateSettings } from "@/api/settings";
import { SettingsPage } from "./SettingsPage";

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn(),
}));
vi.mock("@/api/settings", () => ({
	fetchSettings: vi.fn(),
	updateSettings: vi.fn(),
}));
vi.mock("./components/SeasonsSection", () => ({ SeasonsSection: () => null }));
vi.mock("./components/SportsLocationsSection", () => ({ SportsLocationsSection: () => null }));
vi.mock("./components/WhatsAppLinksSection", () => ({ WhatsAppLinksSection: () => null }));
vi.mock("./components/CalendarLinksSection", () => ({ CalendarLinksSection: () => null }));
vi.mock("./components/NotificationsSection", () => ({ NotificationsSection: () => null }));

const settings: AssociationSettings = {
	siblingDiscount: 10,
	multiActivityDiscount: 10,
	coachChildDiscount: 10,
	siblingMultiActivityCumulative: false,
	siblingCoachChildCumulative: false,
	multiActivityCoachChildCumulative: false,
	educatorChildDiscount: 0,
	siblingEducatorChildCumulative: false,
	multiActivityEducatorChildCumulative: false,
	coachChildEducatorChildCumulative: false,
	paymentDayOfMonth: 1,
	paymentDueDays: 8,
	paymentGraceDays: 30,
	paymentReminderIntervalDays: 15,
	invoicesOnPaymentPage: false,
	birthdayEmailEnabled: false,
	schedulesInfoItems: [],
};

const field = (id: string) => document.getElementById(id) as HTMLInputElement;

async function showPage() {
	render(<SettingsPage />);
	await screen.findByText("Descontos");
}

async function savePayments() {
	await act(async () => {
		fireEvent.submit(field("payment-day").closest("form") as HTMLFormElement);
	});
}

describe("SettingsPage", () => {
	beforeEach(() => {
		vi.mocked(fetchSeasons).mockResolvedValue([]);
		vi.mocked(fetchSettings).mockResolvedValue(settings);
		vi.mocked(updateSettings).mockImplementation(async (request) => request);
	});

	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("saves only the section that was submitted", async () => {
		await showPage();
		fireEvent.change(field("sibling-discount"), { target: { value: "25" } });
		fireEvent.change(field("payment-day"), { target: { value: "5" } });

		await savePayments();

		expect(updateSettings).toHaveBeenCalledWith({
			...settings,
			paymentDayOfMonth: 5,
		});
	});

	it("saves paying invoices on the club's own page with the other payment settings", async () => {
		await showPage();
		fireEvent.click(screen.getByRole("switch", { name: "Pagar faturas na página do clube" }));

		await savePayments();

		expect(updateSettings).toHaveBeenCalledWith({ ...settings, invoicesOnPaymentPage: true });
	});

	it("keeps another section's unsaved draft on screen after saving", async () => {
		await showPage();
		fireEvent.change(field("sibling-discount"), { target: { value: "25" } });

		await savePayments();

		await waitFor(() => expect(field("sibling-discount")).toHaveValue(25));
	});

	it("ignores a second save while one is running", async () => {
		vi.mocked(updateSettings).mockReturnValue(new Promise(() => {}));
		await showPage();

		await savePayments();
		await act(async () => {
			fireEvent.submit(field("sibling-discount").closest("form") as HTMLFormElement);
		});

		expect(updateSettings).toHaveBeenCalledOnce();
	});

	it("builds the next save on what the server last returned", async () => {
		await showPage();
		fireEvent.change(field("payment-day"), { target: { value: "5" } });
		await savePayments();
		fireEvent.change(field("sibling-discount"), { target: { value: "25" } });

		await act(async () => {
			fireEvent.submit(field("sibling-discount").closest("form") as HTMLFormElement);
		});

		expect(updateSettings).toHaveBeenLastCalledWith({
			...settings,
			paymentDayOfMonth: 5,
			siblingDiscount: 25,
		});
	});
});

describe("SettingsPage when the settings fail to load", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("shows the error with a retry instead of loading forever", async () => {
		vi.mocked(fetchSeasons).mockResolvedValue([]);
		vi.mocked(fetchSettings).mockRejectedValueOnce(new Error("down")).mockResolvedValue(settings);

		render(<SettingsPage />);
		fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("Descontos")).toBeInTheDocument();
	});
});
