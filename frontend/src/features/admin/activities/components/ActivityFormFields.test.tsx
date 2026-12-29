import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Coach } from "@/api/coaches";
import type { KitGroupResponse } from "@/api/equipment";
import { ActivityFormFields } from "./ActivityFormFields";

const api = vi.hoisted(() => ({ createCoach: vi.fn(), createSport: vi.fn() }));
vi.mock("@/api/activities", () => api);
vi.mock("@/api/coaches", () => api);

afterEach(cleanup);

function coach(id: string, name: string, overrides: Partial<Coach> = {}): Coach {
	return { id, name, active: true, kind: "COACH", sports: ["Futsal"], ...overrides } as Coach;
}

function kit(name: string): KitGroupResponse {
	return { name, price: 30, itemIds: [], itemQuantities: {}, itemsTotal: 40, activities: [] };
}

function show(sport: string, coaches: Coach[], kits: KitGroupResponse[] = []) {
	const noop = vi.fn();
	const setCoaches = vi.fn();
	const setCoachId = vi.fn();
	const setKitName = vi.fn();
	render(
		<MemoryRouter>
			<ActivityFormFields
				isEdit={false}
				sport={sport}
				setSport={noop}
				level=""
				setLevel={noop}
				schedule={[]}
				setSchedule={noop}
				coachId=""
				setCoachId={setCoachId}
				kitName=""
				setKitName={setKitName}
				price=""
				setPrice={noop}
				location=""
				setLocation={noop}
				program=""
				setProgram={noop}
				birthYears=""
				setBirthYears={noop}
				selectedSchoolYears={new Set()}
				setSelectedSchoolYears={noop}
				startDate=""
				setStartDate={noop}
				note=""
				setNote={noop}
				insuranceFee=""
				setInsuranceFee={noop}
				annualEnrollmentFee=""
				setAnnualEnrollmentFee={noop}
				whatsappGroupLink=""
				setWhatsappGroupLink={noop}
				googleCalendarLink=""
				setGoogleCalendarLink={noop}
				maxAthletes=""
				setMaxAthletes={noop}
				waitlistEnabled={false}
				setWaitlistEnabled={noop}
				sports={["Futsal", "Voleibol"]}
				setSports={noop}
				locations={[]}
				programs={[]}
				coaches={coaches}
				setCoaches={setCoaches}
				kits={kits}
			/>
		</MemoryRouter>,
	);
	return { setCoaches, setCoachId, setKitName, setGoogleCalendarLink: noop };
}

describe("ActivityFormFields coach", () => {
	it("offers only the active coaches of the sport", () => {
		show("Futsal", [
			coach("1", "Rui Costa"),
			coach("2", "Ana Voleibol", { sports: ["Voleibol"] }),
			coach("3", "Bruno Staff", { kind: "STAFF" }),
		]);

		expect(screen.getByRole("option", { name: "Rui Costa" })).toBeInTheDocument();
		expect(screen.queryByRole("option", { name: "Ana Voleibol" })).not.toBeInTheDocument();
		expect(screen.queryByRole("option", { name: "Bruno Staff" })).not.toBeInTheDocument();
	});

	it("creates the inline coach with the activity's sport", async () => {
		const created = coach("9", "Nova Pessoa");
		api.createCoach.mockResolvedValue(created);
		const { setCoachId } = show("Futsal", []);

		await userEvent.click(screen.getByRole("button", { name: "Adicionar treinador" }));
		await userEvent.type(screen.getByPlaceholderText(/nome/i), "Nova Pessoa");
		await userEvent.selectOptions(screen.getByLabelText(/Género/), "F");
		await userEvent.click(screen.getByRole("button", { name: "Criar" }));

		expect(api.createCoach).toHaveBeenCalledWith({
			fullName: "Nova Pessoa",
			gender: "F",
			sports: ["Futsal"],
		});
		expect(setCoachId).toHaveBeenCalledWith("9");
	});
});

describe("ActivityFormFields kit", () => {
	it("offers the kits, with a way to have none", () => {
		show("Futsal", [], [kit("Kit azul"), kit("Kit rosa")]);

		expect(screen.getByRole("option", { name: "Kit azul" })).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "Kit rosa" })).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "Sem kit" })).toBeInTheDocument();
	});

	it("sets the chosen kit", async () => {
		const { setKitName } = show("Futsal", [], [kit("Kit azul")]);

		await userEvent.selectOptions(screen.getByLabelText(/Kit de equipamento/), "Kit azul");

		expect(setKitName).toHaveBeenCalledWith("Kit azul");
	});

	it("links to the equipment configuration to create a kit", () => {
		show("Futsal", []);

		expect(screen.getByRole("link", { name: "Novo kit" })).toHaveAttribute(
			"href",
			"/admin/equipamentos",
		);
	});
});

describe("ActivityFormFields Google Calendar link", () => {
	it("has its own field, reported to the form state as typed", async () => {
		const { setGoogleCalendarLink } = show("Futsal", []);

		await userEvent.type(screen.getByLabelText("Link Google Calendar"), "h");

		expect(setGoogleCalendarLink).toHaveBeenCalledWith("h");
	});
});
