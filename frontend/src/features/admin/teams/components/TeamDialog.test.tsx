import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AdminActivity } from "@/api/activities";
import type { Team } from "@/api/teams";
import { TeamDialog } from "./TeamDialog";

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

const equipaA = {
	id: "t1",
	name: "Equipa A",
	activityId: "act-1",
	sport: "Futsal",
	level: "Benjamins",
	coaches: [{ id: "c2", name: "Filipa Sousa" }],
	athletes: [],
	schedule: [],
} as unknown as Team;

function renderDialog(overrides = {}) {
	const props = {
		sports: mockSports,
		coaches: mockCoaches,
		activities: mockActivities,
		team: null,
		onSave: vi.fn(),
		onClose: vi.fn(),
		...overrides,
	};
	render(<TeamDialog {...props} />);
	const dialog = screen.getByRole("dialog");
	return { ...props, dialog };
}

describe("TeamDialog", () => {
	it("should render form with name, sport, activity, and coach fields", () => {
		const { dialog } = renderDialog();

		expect(within(dialog).getByText("Nova equipa")).toBeInTheDocument();
		expect(within(dialog).getByText("Nome da equipa")).toBeInTheDocument();
		expect(within(dialog).getByLabelText(/^Modalidade/)).toBeInTheDocument();
		expect(within(dialog).getByLabelText(/^Escalão \/ Atividade/)).toBeInTheDocument();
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

		await user.selectOptions(within(dialog).getByLabelText(/^Modalidade/), "Voleibol");
		expect(within(dialog).queryByText("Ricardo Pinto")).not.toBeInTheDocument();
		expect(within(dialog).getByText("Filipa Sousa")).toBeInTheDocument();
	});

	it("should show activities filtered by sport", async () => {
		const user = userEvent.setup();
		const { dialog } = renderDialog();

		// Default sport is FUTSAL, should show Benjamins
		const activitySelect = within(dialog).getByLabelText(/^Escalão \/ Atividade/);
		expect(activitySelect).toContainHTML("Benjamins");

		// Switch to Voleibol
		await user.selectOptions(within(dialog).getByLabelText(/^Modalidade/), "Voleibol");
		expect(activitySelect).toContainHTML("Minis A");
	});

	it("sends the name, the escalão and the coaches ticked", async () => {
		const user = userEvent.setup();
		const { dialog, onSave } = renderDialog();

		await user.type(within(dialog).getByPlaceholderText("Ex: Equipa A"), "Equipa C");
		await user.selectOptions(within(dialog).getByLabelText(/^Escalão \/ Atividade/), "act-1");
		// Click the checkbox for coach c1
		const coachCheckboxes = within(dialog).getAllByRole("checkbox");
		await user.click(coachCheckboxes[0]); // Ricardo Pinto
		await user.click(within(dialog).getByRole("button", { name: "Criar" }));

		expect(onSave).toHaveBeenCalledWith({
			activityId: "act-1",
			name: "Equipa C",
			coachIds: ["c1"],
			schedule: undefined,
			whatsappGroupLink: null,
		});
	});

	it("sends no coaches when none is ticked", async () => {
		const user = userEvent.setup();
		const { dialog, onSave } = renderDialog();

		await user.type(within(dialog).getByPlaceholderText("Ex: Equipa A"), "Equipa D");
		await user.selectOptions(within(dialog).getByLabelText(/^Escalão \/ Atividade/), "act-1");
		await user.click(within(dialog).getByRole("button", { name: "Criar" }));

		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ name: "Equipa D", coachIds: [] }),
		);
	});

	it("sends the team's own WhatsApp group, and null once it is cleared", async () => {
		const user = userEvent.setup();
		const { dialog, onSave } = renderDialog({
			team: { ...equipaA, whatsappGroupLink: "https://chat.whatsapp.com/abc" },
		});
		const link = within(dialog).getByLabelText("Link WhatsApp (opcional)");
		expect(link).toHaveValue("https://chat.whatsapp.com/abc");
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
		expect(onSave.mock.lastCall?.[0].whatsappGroupLink).toBe("https://chat.whatsapp.com/abc");
		await user.clear(link);
		await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
		expect(onSave.mock.lastCall?.[0].whatsappGroupLink).toBeNull();
	});

	it("does not take a link that is not a WhatsApp group", async () => {
		const { dialog } = renderDialog();
		const link = within(dialog).getByLabelText("Link WhatsApp (opcional)");
		await userEvent.type(link, "https://exemplo.pt/grupo");
		expect(link).toBeInvalid();
	});

	it("should call onClose when cancel is clicked", async () => {
		const user = userEvent.setup();
		const { dialog, onClose } = renderDialog();

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
		expect(onClose).toHaveBeenCalled();
	});

	it("keeps a team that exists in its escalão, and its own coaches on offer", () => {
		const { dialog } = renderDialog({
			team: equipaA,
		});

		expect(within(dialog).getByText("Editar equipa")).toBeInTheDocument();
		expect(within(dialog).getByDisplayValue("Equipa A")).toBeInTheDocument();
		expect(within(dialog).queryByLabelText(/^Modalidade/)).not.toBeInTheDocument();
		expect(within(dialog).queryByLabelText(/^Escalão \/ Atividade/)).not.toBeInTheDocument();
		expect(within(dialog).getByRole("checkbox", { name: "Filipa Sousa" })).toBeChecked();
	});

	describe("the training times", () => {
		const monday = { weekday: "MONDAY", startTime: "18:00", endTime: "19:00" };
		const friday = { weekday: "FRIDAY", startTime: "18:30", endTime: "19:30" };
		const activities = [{ ...mockActivities[0], schedule: [monday, friday] }];

		it("are the activity's when none or all of them are ticked", async () => {
			const { dialog, onSave } = renderDialog({ activities, team: equipaA });
			const save = within(dialog).getByRole("button", { name: "Guardar" });
			await userEvent.click(save);
			expect(onSave.mock.lastCall?.[0].schedule).toBeUndefined();
			await userEvent.click(within(dialog).getByRole("checkbox", { name: /Seg/ }));
			await userEvent.click(within(dialog).getByRole("checkbox", { name: /Sex/ }));
			await userEvent.click(save);
			expect(onSave.mock.lastCall?.[0].schedule).toBeUndefined();
		});

		it("are the ones ticked", async () => {
			const { dialog, onSave } = renderDialog({ activities, team: equipaA });
			await userEvent.click(within(dialog).getByRole("checkbox", { name: /Sex/ }));
			await userEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));
			expect(onSave.mock.lastCall?.[0].schedule).toEqual([friday]);
		});

		it("are the activity's again once it no longer has the team's own", async () => {
			const old = { weekday: "TUESDAY", startTime: "17:00", endTime: "18:00" };
			const { dialog, onSave } = renderDialog({
				activities,
				team: { ...equipaA, schedule: [old] },
			});
			await userEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));
			expect(onSave.mock.lastCall?.[0].schedule).toBeUndefined();
		});
	});

	it("should disable submit when name is empty", () => {
		const { dialog } = renderDialog();

		const submitBtn = within(dialog).getByRole("button", { name: "Criar" });
		expect(submitBtn).toBeDisabled();
	});
});
