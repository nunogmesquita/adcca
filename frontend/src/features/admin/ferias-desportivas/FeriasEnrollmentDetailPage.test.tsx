import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeriasEnrollmentDetailPage } from "./FeriasEnrollmentDetailPage";

const api = vi.hoisted(() => ({
	fetchFeriasEnrollment: vi.fn(),
	updateFeriasEnrollment: vi.fn(),
	cancelFeriasEnrollment: vi.fn(),
	deleteFeriasEnrollment: vi.fn(),
	fetchAdminFeriasEdition: vi.fn(),
	previewFeriasChange: vi.fn(),
	applyFeriasChange: vi.fn(),
	previewFeriasCancel: vi.fn(),
	fetchFeriasSiblingCandidates: vi.fn(),
	linkFeriasSiblings: vi.fn(),
	rejectFeriasSiblings: vi.fn(),
	billFeriasEnrollmentAgain: vi.fn(),
}));

vi.mock("@/api/adminFeriasDesportivas", () => api);

const enrollment = {
	id: "enr-2",
	editionId: "ed-2",
	editionName: "Férias da Páscoa 2026",
	parentId: "p-1",
	parentName: "Ana Silva",
	parentEmail: "ana@example.com",
	athleteId: null,
	childName: "Rita Silva",
	childBirthDate: "2015-09-10",
	isAdccaAthlete: false,
	selectedTiers: [],
	selectedDays: ["2026-04-06", "2026-04-07"],
	totalAmount: 60,
	billingMonth: "2026-04",
	status: "INVOICED",
	waitlisted: false,
	observations: null,
	createdAt: "2026-03-01T10:00:00",
	paymentStatus: "PAID",
	amountPaid: 60,
	amountDue: 0,
	refundPending: 0,
	siblingDiscount: false,
	discountPercent: null,
	grossAmount: 60,
	siblingClaimStatus: null,
	siblings: [],
};

const edition = {
	id: "ed-2",
	name: "Férias da Páscoa 2026",
	startDate: "2026-04-06",
	endDate: "2026-04-08",
	maxCapacity: null,
	waitlistEnabled: false,
	dailyPrograms: [],
	holidays: [],
	days: [],
	pricePerDayAthlete: 25,
	pricePerDayNonAthlete: 30,
	pricePerWeekAthlete: null,
	pricePerWeekNonAthlete: null,
	pricePerEditionAthlete: null,
	pricePerEditionNonAthlete: null,
};

function renderPage() {
	return render(
		<MemoryRouter initialEntries={["/admin/ferias-desportivas/inscricoes/enr-2"]}>
			<Routes>
				<Route
					path="/admin/ferias-desportivas/inscricoes/:id"
					element={<FeriasEnrollmentDetailPage />}
				/>
			</Routes>
		</MemoryRouter>,
	);
}

describe("FeriasEnrollmentDetailPage", () => {
	it("links a claimed sibling", async () => {
		const user = userEvent.setup();
		api.fetchFeriasEnrollment.mockResolvedValue({
			...enrollment,
			siblingDiscount: true,
			discountPercent: 10,
			siblingClaimStatus: "PENDING",
		});
		api.fetchFeriasSiblingCandidates.mockResolvedValue([
			{ enrollmentId: "enr-3", childName: "Tomás Silva", parentName: "Ana Silva" },
		]);
		api.linkFeriasSiblings.mockResolvedValue({
			...enrollment,
			siblingDiscount: true,
			discountPercent: 10,
			siblingClaimStatus: "LINKED",
			siblings: [{ enrollmentId: "enr-3", childName: "Tomás Silva", parentName: "Ana Silva" }],
		});
		renderPage();
		expect(await screen.findByText("10% — por confirmar")).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Ligar irmãos" }));
		const dialog = await screen.findByRole("dialog");
		await user.click(within(dialog).getByLabelText("Tomás Silva (Ana Silva)"));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(await screen.findByText("10% — irmãos ligados")).toBeInTheDocument();
		expect(api.linkFeriasSiblings).toHaveBeenCalledWith("enr-2", ["enr-3"]);
	});

	it("opens with the siblings already linked ticked, and saves only new ones", async () => {
		const user = userEvent.setup();
		const linked = { enrollmentId: "enr-3", childName: "Tomás Silva", parentName: "Ana Silva" };
		api.fetchFeriasEnrollment.mockResolvedValue({
			...enrollment,
			siblingDiscount: true,
			discountPercent: 10,
			siblingClaimStatus: "LINKED",
			siblings: [linked],
		});
		api.fetchFeriasSiblingCandidates.mockResolvedValue([
			{ ...linked, linked: true },
			{ enrollmentId: "enr-4", childName: "Rui Costa", parentName: "Pedro Costa", linked: false },
		]);
		api.linkFeriasSiblings.mockResolvedValue({ ...enrollment, siblings: [linked] });
		renderPage();
		await screen.findByText("10% — irmãos ligados");

		await user.click(screen.getByRole("button", { name: "Ligar irmãos" }));
		const dialog = await screen.findByRole("dialog");
		const tomas = within(dialog).getByLabelText("Tomás Silva (Ana Silva) — já ligado");
		expect(tomas).toBeChecked();
		expect(tomas).toBeDisabled();
		expect(within(dialog).getByRole("button", { name: "Guardar" })).toBeDisabled();

		await user.click(within(dialog).getByLabelText("Rui Costa (Pedro Costa)"));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(api.linkFeriasSiblings).toHaveBeenCalledWith("enr-2", ["enr-4"]);
	});

	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchFeriasEnrollment.mockResolvedValue(enrollment);
	});

	it("edits the child in a dialog", async () => {
		const user = userEvent.setup();
		api.updateFeriasEnrollment.mockResolvedValue({ ...enrollment, childName: "Rita S." });
		renderPage();
		await screen.findByRole("heading", { name: "Rita Silva" });

		await user.click(screen.getByRole("button", { name: "Editar criança" }));
		const dialog = await screen.findByRole("dialog");
		const name = within(dialog).getByRole("textbox", { name: /Nome/ });
		await user.clear(name);
		await user.type(name, "Rita S.");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateFeriasEnrollment).toHaveBeenCalledWith("enr-2", {
			childName: "Rita S.",
			childBirthDate: "2015-09-10",
			childNif: "",
			observations: undefined,
		});
	});

	it("changes the days after showing what the family pays more", async () => {
		const user = userEvent.setup();
		api.fetchAdminFeriasEdition.mockResolvedValue(edition);
		api.previewFeriasChange.mockResolvedValue({
			oldTotal: 60,
			newTotal: 90,
			paid: 60,
			unpaidBefore: 0,
			unpaidAfter: 0,
			newInvoice: 30,
			refund: 0,
			fullDays: [],
		});
		api.applyFeriasChange.mockResolvedValue({
			...enrollment,
			selectedDays: ["2026-04-06", "2026-04-07", "2026-04-08"],
			totalAmount: 90,
		});
		renderPage();
		await screen.findByRole("heading", { name: "Rita Silva" });

		await user.click(screen.getByRole("button", { name: "Editar dias e preço" }));
		const dialog = await screen.findByRole("dialog");
		await user.click(await within(dialog).findByLabelText("Selecionar todos os dias"));
		await user.click(within(dialog).getByRole("button", { name: "Rever alteração" }));

		const confirm = await screen.findByRole("dialog", { name: "Confirmar alteração" });
		expect(within(confirm).getByText("Nova fatura para a diferença")).toBeInTheDocument();
		expect(within(confirm).getByText("30,00 €")).toBeInTheDocument();
		await user.click(within(confirm).getByRole("button", { name: "Confirmar alteração" }));

		await waitFor(() =>
			expect(api.applyFeriasChange).toHaveBeenCalledWith("enr-2", {
				selectedDays: ["2026-04-06", "2026-04-07", "2026-04-08"],
				isAdccaAthlete: false,
			}),
		);
	});

	it("shows an empty observations section that can still be edited", async () => {
		const user = userEvent.setup();
		api.updateFeriasEnrollment.mockResolvedValue({ ...enrollment, observations: "Leva lanche" });
		renderPage();
		await screen.findByRole("heading", { name: "Rita Silva" });
		expect(screen.getByText("Sem observações.")).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Editar observações" }));
		const dialog = await screen.findByRole("dialog");
		await user.type(within(dialog).getByRole("textbox"), "Leva lanche");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(await screen.findByText("Leva lanche")).toBeInTheDocument();
		expect(api.updateFeriasEnrollment.mock.calls[0]?.[1].observations).toBe("Leva lanche");
	});
});
