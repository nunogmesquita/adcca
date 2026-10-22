import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Coach } from "@/api/coaches";
import { ActivityFormFields } from "./ActivityFormFields";

const api = vi.hoisted(() => ({ createCoach: vi.fn(), createSport: vi.fn() }));
vi.mock("@/api/admin", () => api);

afterEach(cleanup);

function coach(id: string, name: string, overrides: Partial<Coach> = {}): Coach {
	return { id, name, active: true, kind: "COACH", sports: ["Futsal"], ...overrides } as Coach;
}

function show(sport: string, coaches: Coach[]) {
	const noop = vi.fn();
	const setCoaches = vi.fn();
	const setCoachId = vi.fn();
	render(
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
		/>,
	);
	return { setCoaches, setCoachId };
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

		await userEvent.click(screen.getAllByRole("button", { name: "+" })[1] as HTMLElement);
		await userEvent.type(screen.getByPlaceholderText(/nome/i), "Nova Pessoa");
		await userEvent.click(screen.getByRole("button", { name: "Criar" }));

		expect(api.createCoach).toHaveBeenCalledWith({ fullName: "Nova Pessoa", sports: ["Futsal"] });
		expect(setCoachId).toHaveBeenCalledWith("9");
	});
});
