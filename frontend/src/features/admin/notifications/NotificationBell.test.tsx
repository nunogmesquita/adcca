import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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
import { t } from "@/i18n";
import { NotificationBell } from "./NotificationBell";

vi.mock("@/api/adminNotifications", () => ({
	fetchAdminNotifications: vi.fn(),
	fetchInvoicesToSettle: vi.fn().mockResolvedValue([]),
	settleCancelledEnrollment: vi.fn(),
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
		teamCcExpiry: { total: 0, items: [] },
		waitlist: { total: 0, items: [] },
		cancelledToSettle: { total: 0, items: [] },
		parentArchived: { total: 0, items: [] },
		kitsAbovePrice: { total: 0, items: [] },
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
		waitlist: { total: 0, items: [] },
		cancelledToSettle: { total: 0, items: [] },
		parentArchived: { total: 0, items: [] },
		kitsAbovePrice: { total: 0, items: [] },
		ccExpiry: { total, items },
		teamCcExpiry: { total: 0, items: [] },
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
	it("lists guardians whose CC expired or expires, opening their page", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 1,
			guardianCcExpiry: {
				total: 1,
				items: [
					{
						parentId: "p1",
						parentName: "Ana Santos",
						ccValidity: "2026-10-01",
						status: "EXPIRED",
						idDocumentType: "PASSPORT",
					},
				],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(
			screen.getByText("Documentos de encarregados de educação a expirar"),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ana Santos" })).toHaveAttribute(
			"href",
			"/admin/encarregados-educacao/p1",
		);
		expect(screen.getByText("Passaporte expirado a 01/10/2026")).toBeInTheDocument();
	});

	it("lists technical-team members whose CC expired or expires, without a renewal request", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 2,
			teamCcExpiry: {
				total: 2,
				items: [
					{
						coachId: "c1",
						coachName: "Rui Lopes",
						kind: "COACH",
						ccValidity: "2026-10-01",
						status: "EXPIRED",
					},
					{
						coachId: "c2",
						coachName: "Ana Staff",
						kind: "STAFF",
						ccValidity: "2026-11-20",
						status: "EXPIRING",
					},
				],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByText("CC da equipa técnica a expirar")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Rui Lopes" })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica/c1",
		);
		expect(screen.getByRole("link", { name: /Ana Staff/ })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica/c2",
		);
		expect(screen.getByText("Expirado")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Pedir novo documento/ })).not.toBeInTheDocument();
	});

	it("lists games that ended without a result, linking to the team's season", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 1,
			gamesMissingResult: {
				total: 1,
				items: [
					{
						eventId: "g1",
						teamId: "t1",
						teamName: "Infantis A",
						sport: "Futsal",
						opponent: "GD Fontelo",
						startsAt: "2026-11-08T10:00:00Z",
					},
				],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByRole("link", { name: "Futsal, Infantis A" })).toHaveAttribute(
			"href",
			"/admin/jogos?vista=epoca&team=t1",
		);
		expect(screen.getByText(/Contra GD Fontelo, 8 de novembro/)).toBeInTheDocument();
	});

	it("lists waitlisted enrollments with their place in the queue", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 1,
			waitlist: {
				total: 1,
				items: [
					{
						enrollmentId: "e1",
						athleteId: "a1",
						athleteName: "Rita Costa",
						activity: "Futsal - Petizes",
						position: 2,
					},
				],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByText("1 inscrições em lista de espera")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Rita Costa" })).toHaveAttribute(
			"href",
			"/admin/atletas/a1",
		);
		expect(screen.getByText("Futsal - Petizes · posição 2")).toBeInTheDocument();
	});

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

	it("says there is nothing when no section has anything in it", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({ badgeCount: 0 });
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByText(t("admin.notifications.empty"))).toBeInTheDocument();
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

		expect(screen.getByText("Documentos de atletas a expirar")).toBeInTheDocument();
		expect(screen.getByText("Rui Expirado").getAttribute("href")).toBe("/admin/atletas/ath-old");
		expect(screen.getByText("Cartão de Cidadão expirado a 01/10/2026")).toBeInTheDocument();
		expect(screen.getByText("Cartão de Cidadão expira a 20/11/2026")).toBeInTheDocument();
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
		await userEvent.click(screen.getByText("Pedir novo documento ao encarregado de educação"));
		await userEvent.click(await screen.findByRole("button", { name: "Enviar email" }));

		await waitFor(() => expect(requestCcRenewal).toHaveBeenCalledWith("ath-1"));
		expect(fetchAdminNotifications).toHaveBeenCalledTimes(2);
		expect(screen.queryByText(/envio de emails está desativado/)).not.toBeInTheDocument();
	});

	it("asks before emailing the parent, and sends nothing when cancelled", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue(withCc([ccItem()]));
		renderBell();
		await waitFor(() => expect(screen.getByText("1")).toBeInTheDocument());

		await userEvent.click(screen.getByLabelText("Notificações"));
		await userEvent.click(screen.getByText("Pedir novo documento ao encarregado de educação"));

		const dialog = await screen.findByRole("dialog");
		expect(dialog).toHaveTextContent(/email ao encarregado de educação/);
		await userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		expect(requestCcRenewal).not.toHaveBeenCalled();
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
		await userEvent.click(screen.getByText("Pedir novo documento ao encarregado de educação"));
		await userEvent.click(await screen.findByRole("button", { name: "Enviar email" }));

		expect(await screen.findByText(/envio de emails está desativado/)).toBeInTheDocument();
	});

	it("flags a cancelled enrollment to settle, and opens the settle dialog for it", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 1,
			cancelledToSettle: {
				total: 1,
				items: [
					{
						enrollmentId: "e9",
						athleteId: "a9",
						athleteName: "Rita Costa",
						activity: "Futsal - Petizes",
						cancelledAt: "2026-10-05T10:00:00Z",
						invoiceCount: 2,
					},
				],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByText("Faturas por acertar")).toBeInTheDocument();
		expect(screen.getByText("2 fatura(s) ainda com esta inscrição")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Acertar faturas" }));

		expect(await screen.findByText("Acertar faturas de Rita Costa")).toBeInTheDocument();
	});

	it("lists athletes the parent archived, linking to them", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			parentArchived: {
				total: 1,
				items: [{ athleteId: "a5", athleteName: "Ana Lopes", archivedAt: "2026-10-20T10:00:00Z" }],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByText("Arquivados pelo encarregado de educação")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ana Lopes" })).toHaveAttribute(
			"href",
			"/admin/atletas/a5",
		);
	});

	it("flags a kit priced above its items, linking to the Kits tab of the equipment config", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 1,
			kitsAbovePrice: { total: 1, items: [{ name: "Futsal", price: 45, itemsTotal: 40 }] },
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByRole("link", { name: "Kit Futsal" })).toHaveAttribute(
			"href",
			"/admin/equipamentos?config=kits",
		);
		expect(screen.getByText("45,00 € pelo kit, 40,00 € pelos artigos avulso.")).toBeInTheDocument();
	});

	it("lists Férias bookings whose billing failed, linking to them", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 1,
			campBillingGaps: {
				total: 1,
				items: [
					{
						kind: "FERIAS",
						enrollmentId: "enr-9",
						childName: "Tiago Reis",
						parentName: "Sara Reis",
						editionName: "Natal 2026/2027",
						amount: 45,
					},
				],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByText("Faturação por acertar")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Tiago Reis" })).toHaveAttribute(
			"href",
			"/admin/ferias-desportivas/enr-9",
		);
	});

	it("lists Loja orders to prepare and refunds to make, opening the order", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			badgeCount: 2,
			shopOrders: {
				total: 1,
				items: [{ orderId: "o1", orderNumber: "L-0001", buyerName: "Ana Costa", amount: 20 }],
			},
			shopRefunds: {
				total: 1,
				items: [
					{ refundId: "r1", orderId: "o2", orderNumber: "L-0002", buyerName: null, amount: 10 },
				],
			},
		});
		render(
			<MemoryRouter>
				<NotificationBell />
			</MemoryRouter>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Notificações" }));

		expect(await screen.findByRole("link", { name: "L-0001, Ana Costa" })).toHaveAttribute(
			"href",
			"/admin/equipamentos/loja/o1",
		);
		expect(screen.getByRole("link", { name: "L-0002" })).toHaveAttribute(
			"href",
			"/admin/equipamentos/loja/o2",
		);
		expect(screen.getByText(/^Devolver 10,00/)).toBeInTheDocument();
	});

	it("lists archived EEs brought back by a new sign-up, linking to them", async () => {
		vi.mocked(fetchAdminNotifications).mockResolvedValue({
			...withDuplicates([]),
			parentReactivated: {
				total: 1,
				items: [
					{ parentId: "p-7", parentName: "Rosa Dias", reactivatedAt: "2026-11-30T10:00:00Z" },
				],
			},
		});
		renderBell();
		await userEvent.click(await screen.findByRole("button", { name: "Notificações" }));

		expect(screen.getByText("EE reativados por uma nova inscrição")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Rosa Dias" })).toHaveAttribute(
			"href",
			"/admin/encarregados-educacao/p-7",
		);
	});
});
