import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { ColoniasAdminPage } from "./ColoniasAdminPage";

const api = vi.hoisted(() => ({
	fetchAdminColoniasEditions: vi.fn(),
	fetchColoniasEnrollmentsByEdition: vi.fn(),
	openColoniasEdition: vi.fn(),
	closeColoniasEdition: vi.fn(),
	deleteColoniasEnrollment: vi.fn(),
}));
vi.mock("@/api/adminColonias", () => api);
vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s1", name: "2026/2027", active: true }]),
}));
vi.mock("@/features/admin/shared/CampRefundsPanel", () => ({ CampRefundsPanel: () => null }));

const edition = {
	id: "ed1",
	name: "Colónias 2027",
	startDate: "2027-07-01",
	endDate: "2027-07-15",
	maxCapacity: 40,
	enrollmentCount: 1,
	isOpen: true,
};
const booking = {
	id: "b1",
	childName: "Vicente Ramos",
	childBirthDate: "2020-07-19",
	parentName: "Marta Ramos",
	parentEmail: "marta@example.com",
	status: "CONFIRMED",
	amount: 90,
	createdAt: "2027-05-02T10:00:00Z",
};

beforeEach(() => {
	api.fetchAdminColoniasEditions.mockReset().mockResolvedValue([edition]);
	api.fetchColoniasEnrollmentsByEdition.mockReset().mockResolvedValue([booking]);
	api.closeColoniasEdition.mockReset().mockResolvedValue({ ...edition, isOpen: false });
});

afterEach(() => {
	cleanup();
	sessionStorage.clear();
});

const renderPage = () => render(<ColoniasAdminPage />, { wrapper: MemoryRouter });

describe("ColoniasAdminPage", () => {
	it("lists the bookings of the season's edition, fetched once", async () => {
		renderPage();

		expect(await screen.findByText("Vicente Ramos")).toBeInTheDocument();
		expect(api.fetchAdminColoniasEditions).toHaveBeenCalledExactlyOnceWith("2026/2027");
		expect(api.fetchColoniasEnrollmentsByEdition).toHaveBeenCalledExactlyOnceWith("ed1");
	});

	it("offers to create the edition when the season has none", async () => {
		api.fetchAdminColoniasEditions.mockResolvedValue([]);
		renderPage();

		expect(await screen.findByText(t("admin.colonias.noEdition"))).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: t("admin.colonias.createEdition") }),
		).toBeInTheDocument();
	});

	it("says so when the edition has no bookings yet", async () => {
		api.fetchColoniasEnrollmentsByEdition.mockResolvedValue([]);
		renderPage();

		expect(await screen.findByText(t("admin.colonias.emptyState"))).toBeInTheDocument();
	});

	it("closes the edition to sign-ups", async () => {
		renderPage();

		await userEvent.click(
			await screen.findByRole("button", { name: t("admin.colonias.closeAction") }),
		);

		await waitFor(() => expect(api.closeColoniasEdition).toHaveBeenCalledWith("ed1"));
		expect(
			await screen.findByRole("button", { name: t("admin.colonias.openAction") }),
		).toBeInTheDocument();
	});
});
