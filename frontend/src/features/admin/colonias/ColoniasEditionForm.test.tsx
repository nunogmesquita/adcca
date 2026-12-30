import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteColoniasEdition, fetchAdminColoniasEdition } from "@/api/adminColonias";
import { t } from "@/i18n";
import { ColoniasEditionForm } from "./ColoniasEditionForm";

vi.mock("@/api/adminColonias", () => ({
	createColoniasEdition: vi.fn(),
	deleteColoniasEdition: vi.fn(),
	fetchAdminColoniasEdition: vi.fn().mockResolvedValue({
		id: "e1",
		name: "Colónias de Férias - Verão 2026",
		season: "2026/2027",
		startDate: "2026-07-14",
		endDate: "2026-07-25",
		price: 120,
		maxCapacity: 25,
		waitlistEnabled: false,
		observations: null,
		open: false,
	}),
	updateColoniasEdition: vi.fn(),
}));
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchActiveSeason: vi.fn().mockResolvedValue({ name: "2026/2027", endDate: "2027-06-30" }),
}));

afterEach(cleanup);

function renderSaved() {
	render(
		<MemoryRouter initialEntries={["/admin/colonias/editions/e1/edit"]}>
			<Routes>
				<Route path="/admin/colonias/editions/:id/edit" element={<ColoniasEditionForm />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("ColoniasEditionForm", () => {
	it("takes the price in cents, since it is money", () => {
		// When
		render(
			<MemoryRouter>
				<ColoniasEditionForm />
			</MemoryRouter>,
		);

		// Then
		const price = screen.getByLabelText(t("admin.colonias.editionForm.labelPrice"), {
			exact: false,
		});
		expect(price).toHaveAttribute("step", "0.01");
		expect(price).toHaveAttribute("min", "0");
	});

	it("asks about deleting only once the admin chooses to, not on the form itself", async () => {
		renderSaved();
		const remove = await screen.findByRole("button", { name: "Eliminar edição" });
		expect(screen.queryByText(/Tem a certeza/)).not.toBeInTheDocument();
		await userEvent.click(remove);
		expect(await screen.findByText(/Tem a certeza/)).toBeInTheDocument();
	});

	it("closes the question and says why when the edition can't be deleted", async () => {
		vi.mocked(deleteColoniasEdition).mockRejectedValue(new Error("A edição tem inscrições."));
		renderSaved();
		await userEvent.click(await screen.findByRole("button", { name: "Eliminar edição" }));
		const question = within(screen.getByRole("dialog"));
		await userEvent.click(question.getByRole("button", { name: /Eliminar/ }));

		expect(await screen.findByText("A edição tem inscrições.")).toBeInTheDocument();
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("offers to try again when the edition can't be loaded, not an empty form", async () => {
		vi.mocked(fetchAdminColoniasEdition).mockRejectedValueOnce(new Error("down"));
		renderSaved();
		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByDisplayValue("Colónias de Férias - Verão 2026")).toBeInTheDocument();
	});
});
