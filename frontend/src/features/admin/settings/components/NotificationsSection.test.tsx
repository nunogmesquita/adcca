import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminNotificationSettings } from "@/api/settings";
import { ADMIN_NOTIFICATIONS_CHANGED } from "@/hooks/useAdminNotifications";
import { NotificationsSection } from "./NotificationsSection";

const api = vi.hoisted(() => ({
	fetchNotificationSettings: vi.fn(),
	updateNotificationSettings: vi.fn(),
}));
vi.mock("@/api/settings", async (orig) => ({
	...(await orig<typeof import("@/api/settings")>()),
	...api,
}));

const settings = (over: Partial<AdminNotificationSettings> = {}): AdminNotificationSettings => ({
	emailRecipient: "info@adcca.pt",
	kinds: [
		{ kind: "DUPLICATES", inBell: true, byEmail: false },
		{ kind: "UNPLACED", inBell: true, byEmail: false },
	],
	...over,
});

beforeEach(() => {
	api.fetchNotificationSettings.mockResolvedValue(settings());
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

async function open() {
	render(<NotificationsSection />);
	await userEvent.click(screen.getByRole("button", { name: /Notificações/ }));
}

describe("NotificationsSection", () => {
	it("lists every kind with its bell and email switches, and where the emails go", async () => {
		await open();

		expect(await screen.findByText("Possíveis atletas duplicados")).toBeVisible();
		expect(
			screen.getByRole("switch", { name: 'Mostrar "Possíveis atletas duplicados" no sino' }),
		).toBeChecked();
		expect(
			screen.getByRole("switch", { name: 'Receber email para "Possíveis atletas duplicados"' }),
		).not.toBeChecked();
		expect(screen.getByText(/info@adcca\.pt/)).toBeVisible();
		expect(screen.getByText(/não conta no número do sino/)).toBeVisible();
	});

	it("saves a switch at once and tells the bell to refresh when the bell choice changes", async () => {
		const listener = vi.fn();
		window.addEventListener(ADMIN_NOTIFICATIONS_CHANGED, listener);
		api.updateNotificationSettings.mockResolvedValue(
			settings({
				kinds: [
					{ kind: "DUPLICATES", inBell: false, byEmail: false },
					{ kind: "UNPLACED", inBell: true, byEmail: false },
				],
			}),
		);
		await open();

		await userEvent.click(
			await screen.findByRole("switch", { name: 'Mostrar "Possíveis atletas duplicados" no sino' }),
		);

		expect(api.updateNotificationSettings).toHaveBeenCalledWith([
			{ kind: "DUPLICATES", inBell: false, byEmail: false },
		]);
		await waitFor(() => expect(listener).toHaveBeenCalled());
		window.removeEventListener(ADMIN_NOTIFICATIONS_CHANGED, listener);
	});

	it("puts the switch back and says so when saving fails", async () => {
		api.updateNotificationSettings.mockRejectedValue(new Error("boom"));
		await open();
		const email = await screen.findByRole("switch", {
			name: 'Receber email para "Possíveis atletas duplicados"',
		});

		await userEvent.click(email);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível guardar a escolha",
		);
		expect(email).not.toBeChecked();
	});

	it("shows the load error with a retry instead of loading forever", async () => {
		api.fetchNotificationSettings.mockRejectedValueOnce(new Error("down"));
		await open();

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("Possíveis atletas duplicados")).toBeVisible();
	});

	it("warns when this environment sends no email", async () => {
		api.fetchNotificationSettings.mockResolvedValue(settings({ emailRecipient: null }));
		await open();

		expect(await screen.findByText(/não envia emails/)).toBeVisible();
	});
});
