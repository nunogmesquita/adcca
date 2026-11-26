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
	selectedDays: [],
	totalAmount: 60,
	billingMonth: "2026-04",
	status: "CONFIRMED",
	observations: null,
	createdAt: "2026-03-01T10:00:00",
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
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchFeriasEnrollment.mockResolvedValue(enrollment);
	});

	it("edits the child in a dialog, the ADCCA flag included", async () => {
		// Given
		const user = userEvent.setup();
		api.updateFeriasEnrollment.mockResolvedValue({ ...enrollment, isAdccaAthlete: true });
		renderPage();
		await screen.findByRole("heading", { name: "Rita Silva" });

		// When
		await user.click(screen.getByRole("button", { name: "Editar criança" }));
		const dialog = await screen.findByRole("dialog");
		await user.click(within(dialog).getByRole("checkbox"));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateFeriasEnrollment).toHaveBeenCalledWith("enr-2", {
			childName: "Rita Silva",
			childBirthDate: "2015-09-10",
			childNif: "",
			isAdccaAthlete: true,
			observations: undefined,
		});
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
