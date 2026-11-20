import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
import { RosterEntryForm } from "./RosterEntryForm";

const updateRosterEntry = vi.fn();
vi.mock("@/api/coachTeams", () => ({
	updateRosterEntry: (...args: unknown[]) => updateRosterEntry(...args),
}));

const athlete: SquadAthlete = {
	athleteId: "a1",
	name: "Ana",
	birthDate: "2013-01-01",
	gender: "F",
	jerseyNumber: 7,
	position: null,
	photoUrl: null,
	height: null,
	weight: null,
	injury: null,
	emd: null,
};

afterEach(() => {
	cleanup();
	updateRosterEntry.mockReset();
});

describe("RosterEntryForm", () => {
	it("only offers to save once something changed", async () => {
		render(<RosterEntryForm sport="Futsal" athlete={athlete} teamId="t1" onSaved={vi.fn()} />);
		const save = screen.getByRole("button", { name: "Guardar número e posição" });
		expect(save).toBeDisabled();
		await userEvent.selectOptions(screen.getByRole("combobox"), "ALA");
		expect(save).toBeEnabled();
	});

	it("saves the number and position and hands back the updated player", async () => {
		const updated = { ...athlete, jerseyNumber: 10, position: "PIVOT" as const };
		updateRosterEntry.mockResolvedValue(updated);
		const onSaved = vi.fn();
		render(<RosterEntryForm sport="Futsal" athlete={athlete} teamId="t1" onSaved={onSaved} />);

		const number = screen.getByRole("spinbutton");
		await userEvent.clear(number);
		await userEvent.type(number, "10");
		await userEvent.selectOptions(screen.getByRole("combobox"), "PIVOT");
		await userEvent.click(screen.getByRole("button", { name: "Guardar número e posição" }));

		await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated));
		expect(updateRosterEntry).toHaveBeenCalledWith("t1", "a1", {
			jerseyNumber: 10,
			position: "PIVOT",
		});
	});

	it("shows the server's reason when the number is taken", async () => {
		updateRosterEntry.mockRejectedValue(
			new Error("O número 9 já está atribuído a outro atleta desta equipa"),
		);
		render(<RosterEntryForm sport="Futsal" athlete={athlete} teamId="t1" onSaved={vi.fn()} />);

		const number = screen.getByRole("spinbutton");
		await userEvent.clear(number);
		await userEvent.type(number, "9");
		await userEvent.click(screen.getByRole("button", { name: "Guardar número e posição" }));

		expect(await screen.findByText(/já está atribuído/)).toBeInTheDocument();
	});

	it("refuses a number above 99 without calling the server", async () => {
		render(<RosterEntryForm sport="Futsal" athlete={athlete} teamId="t1" onSaved={vi.fn()} />);
		const number = screen.getByRole("spinbutton");
		await userEvent.clear(number);
		await userEvent.type(number, "100");
		expect(screen.getByText("Indique um número entre 0 e 99.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar número e posição" })).toBeDisabled();
	});

	it("refuses a number a teammate already wears, as admin does", async () => {
		const rui = { ...athlete, athleteId: "a2", name: "Rui", jerseyNumber: 10 };
		render(
			<RosterEntryForm
				sport="Futsal"
				athlete={athlete}
				teammates={[athlete, rui]}
				teamId="t1"
				onSaved={vi.fn()}
			/>,
		);
		const number = screen.getByRole("spinbutton");
		await userEvent.clear(number);
		await userEvent.type(number, "10");
		expect(screen.getByText(/Rui/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar número e posição" })).toBeDisabled();
	});

	it("renders nothing for a sport without numbered shirts or positions", () => {
		const { container } = render(
			<RosterEntryForm sport="Xadrez" athlete={athlete} teamId="t1" onSaved={vi.fn()} />,
		);
		expect(container).toBeEmptyDOMElement();
	});
});
