import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamAthlete } from "@/api/teams";
import { RosterEntryDialog } from "./RosterEntryDialog";

const athlete = (id: string, name: string, jerseyNumber: number | null): TeamAthlete => ({
	id,
	name,
	birthDate: "2013-01-01",
	gender: "M",
	jerseyNumber,
	position: null,
	suspended: false,
});

const ana = athlete("a", "Ana", 7);
const rui = athlete("r", "Rui", 9);

function setup() {
	const onConfirm = vi.fn();
	render(
		<RosterEntryDialog
			athlete={ana}
			teammates={[ana, rui]}
			onConfirm={onConfirm}
			onCancel={vi.fn()}
		/>,
	);
	return onConfirm;
}

afterEach(cleanup);

describe("RosterEntryDialog", () => {
	it("saves a new number together with the position", async () => {
		const onConfirm = setup();
		const number = screen.getByRole("spinbutton");
		await userEvent.clear(number);
		await userEvent.type(number, "10");
		await userEvent.selectOptions(screen.getByRole("combobox"), "FIXO");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(onConfirm).toHaveBeenCalledWith({ jerseyNumber: 10, position: "FIXO" });
	});

	it("refuses a number a teammate already wears", async () => {
		const onConfirm = setup();
		const number = screen.getByRole("spinbutton");
		await userEvent.clear(number);
		await userEvent.type(number, "9");
		expect(screen.getByText("O número 9 já é de Rui.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
		expect(onConfirm).not.toHaveBeenCalled();
	});

	it("clears the number when the field is emptied", async () => {
		const onConfirm = setup();
		await userEvent.clear(screen.getByRole("spinbutton"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(onConfirm).toHaveBeenCalledWith({ jerseyNumber: null, position: null });
	});
});
