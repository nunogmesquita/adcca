import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { FeriasDayPicker } from "./FeriasDayPicker";

const edition = {
	id: "e1",
	name: "Férias Natal 2026",
	startDate: "2026-12-16",
	endDate: "2026-12-18",
	dailyPrograms: [],
	pricePerDayAthlete: 10,
	pricePerDayNonAthlete: 15,
	pricePerWeekAthlete: null,
	pricePerWeekNonAthlete: null,
	pricePerEditionAthlete: null,
	pricePerEditionNonAthlete: null,
} as unknown as FeriasDesportivasEdition;

const days = ["2026-12-16", "2026-12-17", "2026-12-18"];

function renderPicker(selectedDays: string[], setSelectedDays = vi.fn()) {
	render(
		<FeriasDayPicker
			edition={edition}
			isAdccaAthlete={false}
			selectedDays={selectedDays}
			setSelectedDays={setSelectedDays}
		/>,
	);
	return setSelectedDays;
}

describe("FeriasDayPicker select all", () => {
	afterEach(cleanup);

	it("selects every day of the edition", async () => {
		const set = renderPicker(["2026-12-17"]);
		await userEvent.click(screen.getByLabelText("Selecionar todos os dias"));
		expect(set).toHaveBeenCalledWith(days);
	});

	it("clears every day when all are selected", async () => {
		const set = renderPicker(days);
		const all = screen.getByLabelText("Selecionar todos os dias");
		expect(all).toBeChecked();
		await userEvent.click(all);
		expect(set).toHaveBeenCalledWith([]);
	});
});

describe("FeriasDayPicker shut days", () => {
	afterEach(cleanup);

	it("disables holidays and closed days and leaves them out of select all", async () => {
		const set = vi.fn();
		render(
			<FeriasDayPicker
				edition={{
					...edition,
					holidays: [{ date: "2026-12-18", name: "Teste" }],
					dailyPrograms: [{ id: "p", date: "2026-12-17", programName: null, closed: true }],
				}}
				isAdccaAthlete={false}
				selectedDays={[]}
				setSelectedDays={set}
			/>,
		);
		expect(screen.getByText("Feriado (Teste)")).toBeInTheDocument();
		expect(screen.getByText("Encerrado")).toBeInTheDocument();
		await userEvent.click(screen.getByLabelText("Selecionar todos os dias"));
		expect(set).toHaveBeenCalledWith(["2026-12-16"]);
	});
});

describe("FeriasDayPicker booking window", () => {
	afterEach(cleanup);

	it("shuts the days before the first bookable one and leaves them out of select all", async () => {
		const set = vi.fn();
		render(
			<FeriasDayPicker
				edition={edition}
				isAdccaAthlete={false}
				selectedDays={[]}
				setSelectedDays={set}
				bookableFrom="2026-12-17"
			/>,
		);

		expect(screen.getByText("Já passou")).toBeInTheDocument();
		await userEvent.click(screen.getByLabelText("Selecionar todos os dias"));
		expect(set).toHaveBeenCalledWith(["2026-12-17", "2026-12-18"]);
	});

	it("names both months of a week that spans two, and labels the week's checkbox", () => {
		render(
			<FeriasDayPicker
				edition={{ ...edition, startDate: "2027-06-28", endDate: "2027-07-02" }}
				isAdccaAthlete={false}
				selectedDays={[]}
				setSelectedDays={vi.fn()}
			/>,
		);

		const label = screen.getByText(/28 jun\.?–2 jul/);
		expect(
			screen.getByRole("checkbox", { name: `Escolher a ${label.textContent}` }),
		).toBeInTheDocument();
	});

	it("hides the running price when asked to", () => {
		render(
			<FeriasDayPicker
				edition={edition}
				isAdccaAthlete={false}
				selectedDays={days}
				setSelectedDays={vi.fn()}
				showPricing={false}
			/>,
		);
		expect(screen.queryByText("Total")).toBeNull();
	});
});
