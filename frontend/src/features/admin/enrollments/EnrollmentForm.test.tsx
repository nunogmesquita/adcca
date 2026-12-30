import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { EnrollmentForm } from "./EnrollmentForm";

const api = vi.hoisted(() => ({
	deleteAdminEnrollment: vi.fn(),
	fetchLevelsBySport: vi.fn(),
	fetchSports: vi.fn(),
	updateAdminEnrollment: vi.fn(),
}));

vi.mock("@/api/activities", () => api);
vi.mock("@/api/enrollments", () => api);
vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2027-07-31", loading: false }),
}));
vi.mock("@/hooks/useActivityGroups", () => ({ useActivityGroups: () => ({ activities: [] }) }));

const enrollment: EnrollmentSubmissionAdmin = {
	id: "sub-1",
	athlete: {
		id: "ath-1",
		name: "João Silva",
		birthDate: "2015-03-10",
		gender: "M",
		schoolYear: null,
		phone: null,
		nif: null,
		cc: null,
		ccValidity: "2031-05-20",
		address: null,
		zipCode: null,
		city: null,
		height: null,
		weight: null,
		isCaldinhasStudent: false,
	},
	parentName: "Maria Silva",
	parentEmail: "maria@example.com",
	parentPhone: "912345678",
	parentNif: null,
	parentCc: null,
	parentCcValidity: null,
	parentRelation: "MAE",
	whatsAppConsent: true,
	observations: "Chega às 18h",
	season: "2026/2027",
	selections: [{ enrollmentId: "enr-1", sport: "Futsal", level: "Petizes" }],
	isCoachChild: false,
	createdAt: "2026-09-01T10:00:00",
	original: null,
} as EnrollmentSubmissionAdmin;

function renderForm(onClose = vi.fn()) {
	render(
		<MemoryRouter>
			<EnrollmentForm season="2026/2027" enrollment={enrollment} onClose={onClose} />
		</MemoryRouter>,
	);
	return onClose;
}

describe("EnrollmentForm", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchSports.mockResolvedValue(["Futsal"]);
		api.fetchLevelsBySport.mockResolvedValue(["Petizes"]);
	});

	it("has no whole-page edit mode, only one Editar per section", () => {
		renderForm();

		expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
		for (const section of [
			"atleta",
			"encarregado de educação",
			"atividades",
			"informações adicionais",
		]) {
			expect(
				screen.queryByRole("button", { name: new RegExp(`^Editar ${section}`, "i") }),
			).not.toBeNull();
		}
	});

	it("saves the guardian section with the rest of the enrolment unchanged", async () => {
		// Given
		const user = userEvent.setup();
		api.updateAdminEnrollment.mockResolvedValue({ ...enrollment, parentName: "Maria Costa" });
		const onClose = renderForm();

		// When
		await user.click(screen.getByRole("button", { name: /^Editar encarregado/i }));
		const dialog = await screen.findByRole("dialog");
		const name = within(dialog).getByDisplayValue("Maria Silva");
		await user.clear(name);
		await user.type(name, "Maria Costa");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		const request = api.updateAdminEnrollment.mock.calls[0]?.[1];
		expect(request.parent.name).toBe("Maria Costa");
		expect(request.athlete.name).toBe("João Silva");
		expect(request.athlete.ccValidity).toBe("2031-05-20");
		expect(request.observations).toBe("Chega às 18h");
		expect(request.selections).toEqual([{ sport: "Futsal", level: "Petizes" }]);
		expect(screen.getByText("Maria Costa")).toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
	});

	it("saves a new validity for the athlete's card", async () => {
		const user = userEvent.setup();
		api.updateAdminEnrollment.mockResolvedValue(enrollment);
		renderForm();
		await user.click(screen.getByRole("button", { name: /^Editar atleta/i }));
		const dialog = await screen.findByRole("dialog");

		fireEvent.change(within(dialog).getByDisplayValue("2031-05-20"), {
			target: { value: "2036-05-20" },
		});
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.updateAdminEnrollment.mock.calls[0]?.[1].athlete.ccValidity).toBe("2036-05-20");
	});

	it("keeps the dialog open while a required field is empty", async () => {
		const user = userEvent.setup();
		renderForm();
		await user.click(screen.getByRole("button", { name: /^Editar atleta/i }));
		const dialog = await screen.findByRole("dialog");

		await user.clear(within(dialog).getByDisplayValue("João Silva"));
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

		expect(api.updateAdminEnrollment).not.toHaveBeenCalled();
		expect(within(dialog).getByRole("alert")).toBeInTheDocument();
	});

	it("asks before discarding a changed section", async () => {
		const user = userEvent.setup();
		renderForm();
		await user.click(screen.getByRole("button", { name: /^Editar atleta/i }));
		const dialog = await screen.findByRole("dialog");
		await user.type(within(dialog).getByDisplayValue("João Silva"), "x");

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		expect(await screen.findByText("Descartar alterações?")).toBeInTheDocument();
	});

	it("closes an untouched activities dialog without asking", async () => {
		const user = userEvent.setup();
		renderForm();
		await user.click(screen.getByRole("button", { name: /^Editar atividades/i }));
		const dialog = await screen.findByRole("dialog");

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(screen.queryByText("Descartar alterações?")).toBeNull();
	});

	it("deletes the enrolment after asking, and goes back to the list", async () => {
		api.deleteAdminEnrollment.mockResolvedValue(undefined);
		const onClose = renderForm();

		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).getByText(/eliminar a inscrição de João Silva\?/)).toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
		await userEvent.click(within(dialog).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
		expect(api.deleteAdminEnrollment).toHaveBeenCalledWith("sub-1");
	});

	it("says why it could not be deleted, on the page", async () => {
		api.deleteAdminEnrollment.mockRejectedValue(new Error("Tem faturas pagas"));
		const onClose = renderForm();

		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		await userEvent.click(
			within(await screen.findByRole("dialog")).getByRole("button", { name: "Eliminar" }),
		);

		expect(await screen.findByRole("alert")).toHaveTextContent("Tem faturas pagas");
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(onClose).not.toHaveBeenCalled();
	});
});
