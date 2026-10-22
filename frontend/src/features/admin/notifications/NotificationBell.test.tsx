import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type AdminNotifications,
	type CcExpiryNotification,
	fetchAdminNotifications,
	requestCcRenewal,
} from "@/api/adminNotifications";
import { type DuplicateReview, dismissDuplicateReview } from "@/api/duplicateReviews";
import { NotificationBell } from "./NotificationBell";

vi.mock("@/api/adminNotifications", () => ({
	fetchAdminNotifications: vi.fn(),
	requestCcRenewal: vi.fn(),
}));

vi.mock("@/api/duplicateReviews", () => ({
	dismissDuplicateReview: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const review: DuplicateReview = {
	id: "rev-1",
	newAthleteId: "new-1",
	newAthleteName: "João Silva",
	matchedAthleteId: "match-1",
	matchedAthleteName: "João P. Silva",
	matchType: "NEAR_MISS",
	createdAt: "2026-09-01T10:00:00Z",
};

function withDuplicates(items: DuplicateReview[]): AdminNotifications {
	return {
		badgeCount: items.length,
		duplicates: { total: items.length, items },
		ccExpiry: { total: 0, items: [] },
	};
}

function ccItem(overrides: Partial<CcExpiryNotification> = {}): CcExpiryNotification {
	return {
		athleteId: "ath-1",
		athleteName: "Maria Costa",
		ccValidity: "2026-11-20",
		status: "EXPIRING",
		renewalRequestedAt: null,
		...overrides,
	};
}

function withCc(items: CcExpiryNotification[], total = items.length): AdminNotifications {
	return {
		badgeCount: total,
		duplicates: { total: 0, items: [] },
		ccExpiry: { total, items },
	};
}

function withLicenses(
	items: LicenseExpiryNotification[],
	total = items.length,
): AdminNotifications {
	return {
		badgeCount: total,
		duplicates: { total: 0, items: [] },
		ccExpiry: { total: 0, items: [] },
		licenseExpiry: { total, items },
	};
}

function renderBell() {
	return render(
		<MemoryRouter>
			<NotificationBell />
		</MemoryRouter>,
	);
}

describe("NotificationBell", () => {
	it("shows a badge with the pending count", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withDuplicates([review]));
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());
	});

	it("no badge when there are no pending reviews", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withDuplicates([]));
		renderBell();
		await waitFor(() => expect(fetchAdminNotifications).toHaveBeenCalled());
		expect(screen.queryByText("1")).not.toBeInTheDocument();
	});

	it("lists both suspected athletes with links on open", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withDuplicates([review]));
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));

		const newLink = screen.getByText("João Silva");
		const matchLink = screen.getByText("João P. Silva");
		expect(newLink.getAttribute("href")).toBe("/admin/atletas/new-1");
		expect(matchLink.getAttribute("href")).toBe("/admin/atletas/match-1");
	});

	it("dismisses a review and refreshes", async () => {
		vi.mocked(fetchAdminNotifications)
			.mockResolvedValueOnce(withDuplicates([review]))
			.mockResolvedValueOnce(withDuplicates([]));
		vi.mocked(dismissDuplicateReview).mockResolvedValue();
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));
		await userEvent.click(screen.getByText("Dispensar (são atletas diferentes)"));

		await waitFor(() => expect(dismissDuplicateReview).toHaveBeenCalledWith("rev-1"));
	});

	it("tags strong-ID duplicates", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(
			withDuplicates([{ ...review, matchType: "CONFIDENT" }]),
		);
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));

		expect(screen.getByText("Mesmo CC/NIF")).toBeInTheDocument();
	});

	it("lists expiring and expired CCs with the athlete link", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(
			withCc([
				ccItem({
					athleteId: "ath-old",
					athleteName: "Rui Expirado",
					ccValidity: "2026-10-01",
					status: "EXPIRED",
				}),
				ccItem(),
			]),
		);
		renderBell();
		await waitFor(() => expect(screen.getByText("2")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));

		expect(screen.getByText("CC a expirar")).toBeInTheDocument();
		expect(screen.getByText("Rui Expirado").getAttribute("href")).toBe("/admin/atletas/ath-old");
		expect(screen.getByText("CC expirado a 01/10/2026")).toBeInTheDocument();
		expect(screen.getByText("CC expira a 20/11/2026")).toBeInTheDocument();
		expect(screen.queryByText(/Ver todos/)).not.toBeInTheDocument();
	});

	it("links to the filtered athletes list when CC items are capped", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withCc([ccItem()], 14));
		renderBell();
		await waitFor(() => expect(screen.getByText("14")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));

		expect(screen.getByText("Ver todos (14)").getAttribute("href")).toBe("/admin/atletas?cc=alert");
	});

	it("asks the parent for a new CC and refreshes", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withCc([ccItem()]));
		vi.mocked(requestCcRenewal).mockResolvedValue({
			requestedAt: "2026-10-14T10:00:00Z",
			emailSent: true,
		});
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));
		await userEvent.click(screen.getByText("Pedir novo CC ao Enc. de educação"));

		await waitFor(() => expect(requestCcRenewal).toHaveBeenCalledWith("ath-1"));
		expect(fetchAdminNotifications).toHaveBeenCalledTimes(2);
		expect(screen.queryByText(/envio de emails está desativado/)).not.toBeInTheDocument();
	});

	it("shows when the request was sent and offers to resend", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(
			withCc([ccItem({ renewalRequestedAt: "2026-10-10T09:00:00Z" })]),
		);
		renderBell();
		await waitFor(() => expect(fetchAdminNotifications).toHaveBeenCalled());

		await userEvent.click(screen.getByLabelText("Notificações"));

		expect(screen.getByText("Pedido enviado em 10/10/2026")).toBeInTheDocument();
		expect(screen.getByText("Reenviar")).toBeInTheDocument();
	});

	it("tells the admin when email is disabled", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withCc([ccItem()]));
		vi.mocked(requestCcRenewal).mockResolvedValue({
			requestedAt: "2026-10-14T10:00:00Z",
			emailSent: false,
		});
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));
		await userEvent.click(screen.getByText("Pedir novo CC ao Enc. de educação"));

		expect(await screen.findByText(/envio de emails está desativado/)).toBeInTheDocument();
	});

	it("lists coaches whose licence expired or is about to, linking to the coach", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(
			withLicenses([
				{
					coachId: "c1",
					coachName: "Rita Costa",
					licenseType: "TPTD",
					licenseValidUntil: "2026-09-01",
					status: "EXPIRED",
				},
				{
					coachId: "c2",
					coachName: "Bruno Lima",
					licenseType: "UEFA",
					licenseValidUntil: "2026-11-05",
					status: "EXPIRING",
				},
			]),
		);
		renderBell();

		await userEvent.click(await screen.findByRole("button", { name: /Notificações/ }));

		expect(screen.getByText("Licenças de treinador")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Rita Costa" })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica/c1",
		);
		expect(screen.getByText("Licença TPTD expirada a 01/09/2026")).toBeInTheDocument();
		expect(screen.getByText("Licença UEFA válida até 05/11/2026")).toBeInTheDocument();
	});

	it("links to the whole team when there are more licences than shown", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(
			withLicenses(
				[
					{
						coachId: "c1",
						coachName: "Rita Costa",
						licenseType: "TPTD",
						licenseValidUntil: "2026-09-01",
						status: "EXPIRED",
					},
				],
				14,
			),
		);
		renderBell();

		await userEvent.click(await screen.findByRole("button", { name: /Notificações/ }));

		expect(screen.getByRole("link", { name: "Ver todos (14)" })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica",
		);
	});

	it("still works against a server that does not send licence alerts yet", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withDuplicates([review]));
		renderBell();

		await userEvent.click(await screen.findByRole("button", { name: /Notificações/ }));

		expect(screen.queryByText("Licenças de treinador")).toBeNull();
		expect(screen.getByText("João Silva")).toBeInTheDocument();
	});
});
