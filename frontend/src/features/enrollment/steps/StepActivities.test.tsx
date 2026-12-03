import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActivityGroupResponse } from "@/api/client";
import { SCHOOL_YEARS } from "@/data/constants";
import { StepActivities } from "./StepActivities";

// The schedule notes are not what these tests are about: the built-in ones, as when the API is down.
vi.mock("@/api/client", async (original) => {
	const actual = await original<typeof import("@/api/client")>();
	return {
		...actual,
		fetchSchedulesContent: vi.fn().mockResolvedValue(actual.SCHEDULES_CONTENT_FALLBACK),
	};
});

afterEach(() => {
	cleanup();
});

const futsal: ActivityGroupResponse = {
	sport: "Futsal",
	level: "BENJAMINS",
	program: "Regular",
	price: 25,
	location: "Pavilhão",
	birthYears: [2016, 2017],
	schoolYears: [],
	scheduleOptions: [{ slots: [{ weekday: "MONDAY", startTime: "18:00", endTime: "19:00" }] }],
	note: null,
};

function Harness({
	initialBirthDate = "",
	initialSelections = [],
	onNext = vi.fn(),
	preselect = null,
}: {
	initialBirthDate?: string;
	initialSelections?: { sport: string; level: string }[];
	onNext?: () => void;
	preselect?: { sport: string; level: string } | null;
}) {
	const [birthDate, setBirthDate] = useState(initialBirthDate);
	const [schoolYear, setSchoolYear] = useState(initialBirthDate ? "ANO_4" : "");
	const [selections, setSelections] = useState(initialSelections);
	return (
		<>
			<StepActivities
				activities={[futsal]}
				loading={false}
				birthYear={birthDate ? Number(birthDate.slice(0, 4)) : null}
				schoolYear={schoolYear}
				selections={selections}
				setSelections={setSelections}
				athleteName=""
				athleteGender=""
				onBack={vi.fn()}
				onNext={onNext}
				ageQuestion={{ birthDate, setBirthDate, schoolYear, setSchoolYear }}
				preselect={preselect}
			/>
			<output>{selections.map((s) => s.sport).join(",") || "none"}</output>
		</>
	);
}

describe("StepActivities full activities", () => {
	function showFull(over: Partial<ActivityGroupResponse>) {
		render(
			<StepActivities
				activities={[{ ...futsal, ...over }]}
				loading={false}
				birthYear={2016}
				schoolYear="ANO_4"
				selections={[]}
				setSelections={vi.fn()}
				athleteName=""
				athleteGender=""
				onBack={vi.fn()}
				onNext={vi.fn()}
			/>,
		);
	}

	it("lists a timetable two activities share only once", () => {
		const slots = [{ weekday: "MONDAY", startTime: "17:15", endTime: "18:15" }];
		showFull({ scheduleOptions: [{ slots }, { slots }] });
		expect(screen.getAllByText(/17:15-18:15/)).toHaveLength(1);
	});

	it("lists an activity's timetable team by team and says the club picks the team", () => {
		showFull({
			scheduleOptions: [
				{
					team: "Infantis A",
					slots: [{ weekday: "MONDAY", startTime: "19:15", endTime: "20:15" }],
				},
				{
					team: "Infantis B",
					slots: [{ weekday: "WEDNESDAY", startTime: "17:15", endTime: "18:15" }],
				},
			],
		});
		expect(screen.getByText("Infantis A:")).toBeInTheDocument();
		expect(screen.getByText("Infantis B:")).toBeInTheDocument();
		expect(screen.getByText(/o clube escolhe qual depois da inscrição/)).toBeInTheDocument();
	});

	it("labels a full activity with a waiting list and lets the parent choose it", () => {
		showFull({ full: true, waitlistEnabled: true });
		expect(screen.getByText("Lotado – lista de espera")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Futsal/ })).toBeEnabled();
	});

	it("shows a full activity without a waiting list as closed", () => {
		showFull({ full: true, waitlistEnabled: false });
		expect(screen.getByText("Lotado")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Futsal/ })).toBeDisabled();
	});

	it("shows nothing for an activity with room", () => {
		showFull({ full: false });
		expect(screen.queryByText(/Lotado/)).toBeNull();
	});
	it("shows the activity's note to the parent", () => {
		showFull({ note: "Trazer sapatilhas de pavilhão" });
		expect(screen.getByRole("button", { name: /Futsal/ })).toHaveTextContent(
			"Trazer sapatilhas de pavilhão",
		);
	});

	it("shows no note when it is blank", () => {
		showFull({ note: "   " });
		expect(screen.getByRole("button", { name: /Futsal/ }).querySelector("p")).toBeNull();
	});
});

describe("StepActivities as the first step", () => {
	it("asks for birth date and school year before listing activities", async () => {
		const user = userEvent.setup();
		const onNext = vi.fn();
		render(<Harness onNext={onNext} />);

		expect(screen.queryByText(/Indique a data de nascimento/)).toBeNull();
		expect(screen.queryByRole("button", { name: /^Futsal/ })).toBeNull();
		expect(screen.getAllByRole("option")).toHaveLength(SCHOOL_YEARS.length + 1);

		await user.click(screen.getByRole("button", { name: /Continuar/ }));
		expect(onNext).not.toHaveBeenCalled();
		expect(screen.getByLabelText("Data de nascimento")).toHaveAttribute("aria-invalid", "true");
	});

	it("will not continue on a birth date that is today or later", async () => {
		const user = userEvent.setup();
		const onNext = vi.fn();
		const future = `${new Date().getFullYear() + 1}-01-01`;
		render(<Harness initialBirthDate={future} onNext={onNext} />);

		expect(
			screen.getByText("A data de nascimento tem de ser anterior a hoje."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: /Continuar/ }));
		expect(onNext).not.toHaveBeenCalled();
	});

	it("lists the activities open to the birth year and continues once one is chosen", async () => {
		const user = userEvent.setup();
		const onNext = vi.fn();
		render(<Harness initialBirthDate="2016-05-10" onNext={onNext} />);

		await user.click(screen.getByRole("button", { name: /^Futsal/ }));
		expect(screen.getByRole("button", { name: /^Futsal/ })).toHaveAttribute("aria-pressed", "true");
		await user.click(screen.getByRole("button", { name: /Continuar/ }));
		expect(onNext).toHaveBeenCalledOnce();
	});

	it("says when no activity fits and drops choices that no longer fit", async () => {
		render(
			<Harness
				initialBirthDate="2010-05-10"
				initialSelections={[{ sport: "Futsal", level: "BENJAMINS" }]}
			/>,
		);

		expect(
			screen.getByText("Nenhuma atividade disponível para os dados indicados."),
		).toBeInTheDocument();
		expect(await screen.findByText("none")).toBeInTheDocument();
	});

	it("selects the activity chosen before the form once the age opens it", async () => {
		render(
			<Harness initialBirthDate="2016-05-10" preselect={{ sport: "Futsal", level: "BENJAMINS" }} />,
		);

		await waitFor(() => expect(document.querySelector("output")).toHaveTextContent("Futsal"));
		expect(screen.getByRole("button", { name: /^Futsal/ })).toHaveAttribute("aria-pressed", "true");
	});

	it("says so when the activity chosen before the form doesn't fit the age", () => {
		render(
			<Harness initialBirthDate="2010-05-10" preselect={{ sport: "Futsal", level: "BENJAMINS" }} />,
		);

		expect(
			screen.getByText(/A atividade de Futsal que escolheu não está aberta/),
		).toBeInTheDocument();
	});
});

describe("StepActivities activity cards", () => {
	it("names the level, so two groups of one sport can be told apart", () => {
		render(
			<StepActivities
				activities={[
					{ ...futsal, level: "Petizes", birthYears: [2016] },
					{ ...futsal, level: "Infantis", birthYears: [2016] },
				]}
				loading={false}
				birthYear={2016}
				schoolYear="ANO_4"
				selections={[]}
				setSelections={vi.fn()}
				athleteName=""
				athleteGender=""
				onBack={vi.fn()}
				onNext={vi.fn()}
			/>,
		);
		expect(screen.getByText("Petizes")).toBeInTheDocument();
		expect(screen.getByText("Infantis")).toBeInTheDocument();
	});
});
