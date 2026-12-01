import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ColoniasEnrollmentDetailPage } from "./ColoniasEnrollmentDetailPage";

const api = vi.hoisted(() => ({
	fetchColoniasEnrollment: vi.fn(),
	updateColoniasEnrollment: vi.fn(),
	cancelColoniasEnrollment: vi.fn(),
	deleteColoniasEnrollment: vi.fn(),
	billColoniasEnrollmentAgain: vi.fn(),
}));

vi.mock("@/api/adminColonias", () => api);

const enrollment = {
	id: "enr-1",
	editionId: "ed-1",
	editionName: "Colónias Verão 2026",
	parentId: "p-1",
	parentName: "Ana Silva",
	parentEmail: "ana@example.com",
	athleteId: null,
	childName: "Tomás Silva",
	childBirthDate: "2016-04-02",
	schoolYear: "4",
	amount: 120,
	billingMonth: "2026-07",
	status: "CONFIRMED",
	waitlisted: false,
	observations: "Alérgico a frutos secos",
	createdAt: "2026-05-01T10:00:00",
};

function renderPage(readOnly = false) {
	return render(
		<ReadOnlyProvider readOnly={readOnly}>
			<MemoryRouter initialEntries={["/admin/colonias/inscricoes/enr-1"]}>
				<Routes>
					<Route path="/admin/colonias/inscricoes/:id" element={<ColoniasEnrollmentDetailPage />} />
				</Routes>
			</MemoryRouter>
		</ReadOnlyProvider>,
	);
}

describe("ColoniasEnrollmentDetailPage", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchColoniasEnrollment.mockResolvedValue(enrollment);
	});

	it("says a failed load is a failure, not a missing place, and retries", async () => {
		api.fetchColoniasEnrollment
			.mockRejectedValueOnce(new Error("HTTP 500"))
			.mockResolvedValueOnce(enrollment);
		renderPage();

		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByRole("heading", { name: enrollment.childName })).toBeInTheDocument();
	});

	it("edits the child in a dialog and keeps the observations", async () => {
		// Given
		const user = userEvent.setup();
		api.updateColoniasEnrollment.mockResolvedValue({ ...enrollment, childName: "Tomás Costa" });
		renderPage();
		await screen.findByRole("heading", { name: "Tomás Silva" });

		// When
		await user.click(screen.getByRole("button", { name: "Editar criança" }));
		const dialog = await screen.findByRole("dialog");
		const name = within(dialog).getByDisplayValue("Tomás Silva");
		await user.clear(name);
		await user.type(name, "Tomás Costa");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateColoniasEnrollment).toHaveBeenCalledWith("enr-1", {
			childName: "Tomás Costa",
			childBirthDate: "2016-04-02",
			schoolYear: "4",
			observations: "Alérgico a frutos secos",
		});
		expect(screen.getByRole("heading", { name: "Tomás Costa" })).toBeInTheDocument();
	});

	it("edits the observations in their own dialog and keeps the child", async () => {
		// Given
		const user = userEvent.setup();
		api.updateColoniasEnrollment.mockResolvedValue({ ...enrollment, observations: "Sem glúten" });
		renderPage();
		await screen.findByRole("heading", { name: "Tomás Silva" });

		// When
		await user.click(screen.getByRole("button", { name: "Editar observações" }));
		const dialog = await screen.findByRole("dialog");
		const box = within(dialog).getByDisplayValue("Alérgico a frutos secos");
		await user.clear(box);
		await user.type(box, "Sem glúten");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(api.updateColoniasEnrollment).toHaveBeenCalledTimes(1));
		expect(api.updateColoniasEnrollment.mock.calls[0]?.[1]).toMatchObject({
			childName: "Tomás Silva",
			observations: "Sem glúten",
		});
		expect(await screen.findByText("Sem glúten")).toBeInTheDocument();
	});

	it("asks before discarding a changed section", async () => {
		const user = userEvent.setup();
		renderPage();
		await screen.findByRole("heading", { name: "Tomás Silva" });
		await user.click(screen.getByRole("button", { name: "Editar criança" }));
		const dialog = await screen.findByRole("dialog");
		await user.type(within(dialog).getByDisplayValue("Tomás Silva"), "x");

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		expect(await screen.findByText("Descartar alterações?")).toBeInTheDocument();
		expect(api.updateColoniasEnrollment).not.toHaveBeenCalled();
	});

	it("shows the save error inside the dialog", async () => {
		const user = userEvent.setup();
		api.updateColoniasEnrollment.mockRejectedValue(new Error("Falha ao guardar"));
		renderPage();
		await screen.findByRole("heading", { name: "Tomás Silva" });
		await user.click(screen.getByRole("button", { name: "Editar criança" }));
		const dialog = await screen.findByRole("dialog");

		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(await within(dialog).findByText("Falha ao guardar")).toBeInTheDocument();
	});

	it("offers no edit buttons when read-only", async () => {
		renderPage(true);
		await screen.findByRole("heading", { name: "Tomás Silva" });

		expect(screen.queryByRole("button", { name: /^Editar/ })).toBeNull();
	});
});
