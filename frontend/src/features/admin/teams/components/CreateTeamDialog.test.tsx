import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AdminActivity } from "@/api/activities";
import { CreateTeamDialog } from "./CreateTeamDialog";

const mockCoaches = [
	{
		id: "c1",
		name: "Ricardo Pinto",
		birthDate: null,
		sports: ["Futsal"],
		phone: null,
		email: null,
		nif: null,
		cc: null,
	},
	{
		id: "c2",
		name: "Filipa Sousa",
		birthDate: null,
		sports: ["Voleibol"],
		phone: null,
		email: null,
		nif: null,
		cc: null,
	},
];

const mockActivities = [
	{
		id: "act-1",
		sport: "Futsal",
		level: "Benjamins",
		season: "2026/2027",
		schedule: [],
		coach: "Ricardo Pinto",
		price: 28,
		location: "Pavilhão",
		program: "Regular",
		birthYears: [2016, 2017],
		schoolYears: [],
		startDate: null,
		note: null,
		insuranceFee: null,
		annualEnrollmentFee: null,
		enrolledAthleteCount: 0,
	},
	{
		id: "act-2",
		sport: "Voleibol",
		level: "Minis A",
		season: "2026/2027",
		schedule: [],
		coach: null,
		price: 27,
		location: "Pavilhão",
		program: "Regular",
		birthYears: [],
		schoolYears: [],
		startDate: null,
		note: null,
		insuranceFee: null,
		annualEnrollmentFee: null,
		enrolledAthleteCount: 0,
	},
] as AdminActivity[];

const mockSports = ["Futsal", "Voleibol"];

function renderDialog(overrides = {}) {
	const props = {
		sports: mockSports,
		coaches: mockCoaches,
		activities: mockActivities,
		onConfirm: vi.fn(),
		onCancel: vi.fn(),
		...overrides,
	};
	render(<CreateTeamDialog {...props} />);
	const dialog = screen.getByRole("dialog");
	return { ...props, dialog };
}

describe("CreateTeamDialog", () => {
	it("should render form with name, sport, activity, and coach fields", () => {
		const { dialog } = renderDialog();

		expect(within(dialog).getByText("Nova equipa")).toBeInTheDocument();
		expect(within(dialog).getByText("Nome da equipa")).toBeInTheDocument();
		expect(within(dialog).getByLabelText("Modalidade")).toBeInTheDocument();
		expect(within(dialog).getByLabelText("Escalão / Atividade")).toBeInTheDocument();
		expect(within(dialog).getByText("Treinador (opcional)")).toBeInTheDocument();
	});

	it("should show coaches as checkboxes", () => {
		const { dialog } = renderDialog();

		expect(within(dialog).getByText("Ricardo Pinto")).toBeInTheDocument();
		expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
	});

	it("should only offer coaches that have the selected sport as speciality", async () => {
		const user = userEvent.setup();
		const { dialog } = renderDialog();

		expect(within(dialog).getByText("Ricardo Pinto")).toBeInTheDocument();
		expect(within(dialog).queryByText("Filipa Sousa")).not.toBeInTheDocument();

		await user.selectOptions(within(dialog).getByLabelText("Modalidade"), "Voleibol");
		expect(within(dialog).queryByText("Ricardo Pinto")).not.toBeInTheDocument();
		expect(within(dialog).getByText("Filipa Sousa")).toBeInTheDocument();
	});

	it("should show activities filtered by sport", async () => {
		const user = userEvent.setup();
		const { dialog } = renderDialog();

		// Default sport is FUTSAL, should show Benjamins
		const activitySelect = within(dialog).getByLabelText("Escalão / Atividade");
		expect(activitySelect).toContainHTML("Benjamins");

		// Switch to Voleibol
		await user.selectOptions(within(dialog).getByLabelText("Modalidade"), "Voleibol");
		expect(activitySelect).toContainHTML("Minis A");
	});

	it("should call onConfirm with name, activityId, and coachIds", async () => {
		const user = userEvent.setup();
		const { dialog, onConfirm } = renderDialog();

		await user.type(within(dialog).getByPlaceholderText("Ex: Equipa A"), "Equipa C");
		await user.selectOptions(within(dialog).getByLabelText("Escalão / Atividade"), "act-1");
		// Click the checkbox for coach c1
		const coachCheckboxes = within(dialog).getAllByRole("checkbox");
		await user.click(coachCheckboxes[0]); // Ricardo Pinto
		await user.click(within(dialog).getByRole("button", { name: "Criar" }));

		expect(onConfirm).toHaveBeenCalledWith("Equipa C", "act-1", ["c1"], undefined, null);
	});

	it("should call onConfirm without coachIds when none selected", async () => {
		const user = userEvent.setup();
		const { dialog, onConfirm } = renderDialog();

		await user.type(within(dialog).getByPlaceholderText("Ex: Equipa A"), "Equipa D");
		await user.selectOptions(within(dialog).getByLabelText("Escalão / Atividade"), "act-1");
		await user.click(within(dialog).getByRole("button", { name: "Criar" }));

		expect(onConfirm).toHaveBeenCalledWith("Equipa D", "act-1", undefined, undefined, null);
	});

	it("sends the team's own WhatsApp group, and null once it is cleared", async () => {
		const user = userEvent.setup();
		const { dialog, onConfirm } = renderDialog({
			initialName: "Equipa A",
			initialActivityId: "act-1",
			initialWhatsappGroupLink: "https://chat.whatsapp.com/abc",
			editMode: true,
		});
		const link = within(dialog).getByLabelText("Link WhatsApp (opcional)");
		expect(link).toHaveValue("https://chat.whatsapp.com/abc");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
		expect(onConfirm.mock.lastCall?.[4]).toBe("https://chat.whatsapp.com/abc");
		await user.clear(link);
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
		expect(onConfirm.mock.lastCall?.[4]).toBeNull();
	});

	it("does not take a link that is not a WhatsApp group", async () => {
		const { dialog } = renderDialog();
		const link = within(dialog).getByLabelText("Link WhatsApp (opcional)");
		await userEvent.type(link, "https://exemplo.pt/grupo");
		expect(link).toBeInvalid();
	});

	it("should call onCancel when cancel is clicked", async () => {
		const user = userEvent.setup();
		const { dialog, onCancel } = renderDialog();

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
		expect(onCancel).toHaveBeenCalled();
	});

	it("should hide sport/activity fields when in edit mode", () => {
		const { dialog } = renderDialog({
			initialName: "Equipa A",
			initialCoachIds: ["c2"],
			initialActivityId: "act-1",
			title: "Editar equipa",
			editMode: true,
		});

		expect(within(dialog).getByText("Editar equipa")).toBeInTheDocument();
		expect(within(dialog).getByDisplayValue("Equipa A")).toBeInTheDocument();
		expect(within(dialog).queryByLabelText("Modalidade")).not.toBeInTheDocument();
		expect(within(dialog).queryByLabelText("Escalão / Atividade")).not.toBeInTheDocument();
		expect(within(dialog).getByRole("button", { name: "Guardar" })).toBeInTheDocument();
	});

	it("should disable submit when name is empty", () => {
		const { dialog } = renderDialog();

		const submitBtn = within(dialog).getByRole("button", { name: "Criar" });
		expect(submitBtn).toBeDisabled();
	});
});
