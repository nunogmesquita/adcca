import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RosterEntryFields } from "./RosterEntryFields";

function setup(props: Partial<React.ComponentProps<typeof RosterEntryFields>> = {}) {
	const onJerseyNumberChange = vi.fn();
	const onPositionChange = vi.fn();
	render(
		<RosterEntryFields
			sport="Futsal"
			canEditPosition
			jerseyNumber=""
			position={null}
			onJerseyNumberChange={onJerseyNumberChange}
			onPositionChange={onPositionChange}
			{...props}
		/>,
	);
	return { onJerseyNumberChange, onPositionChange };
}

afterEach(cleanup);

describe("RosterEntryFields", () => {
	it("reports the typed number", async () => {
		const { onJerseyNumberChange } = setup();
		await userEvent.type(screen.getByRole("spinbutton"), "7");
		expect(onJerseyNumberChange).toHaveBeenCalledWith("7");
	});

	it("offers every position and reports the chosen one", async () => {
		const { onPositionChange } = setup();
		const select = screen.getByRole("combobox");
		expect(screen.getAllByRole("option")).toHaveLength(6);
		await userEvent.selectOptions(select, "PIVOT");
		expect(onPositionChange).toHaveBeenCalledWith("PIVOT");
	});

	it("clears the position when 'Sem posição' is chosen", async () => {
		const { onPositionChange } = setup({ position: "ALA" });
		await userEvent.selectOptions(screen.getByRole("combobox"), "");
		expect(onPositionChange).toHaveBeenCalledWith(null);
	});

	it("shows why the number is refused", () => {
		setup({ jerseyNumber: "7", numberError: "O número 7 já é de Ana." });
		expect(screen.getByText("O número 7 já é de Ana.")).toBeInTheDocument();
		expect(screen.getByRole("spinbutton")).toHaveAttribute("aria-invalid", "true");
	});

	it("shows only the shirt number for the volleyball Minis", () => {
		setup({ sport: "Voleibol", level: "Minis A" });
		expect(screen.getByRole("spinbutton")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});

	it("offers volleyball's own positions from the Infantis", () => {
		setup({ sport: "Voleibol", level: "Infantis" });
		expect(screen.getByRole("option", { name: "Líbero" })).toBeInTheDocument();
		expect(screen.queryByRole("option", { name: "Pivô" })).not.toBeInTheDocument();
	});

	it("shows neither field for a sport without numbered shirts or positions", () => {
		setup({ sport: "Xadrez" });
		expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});

	it("shows the position as read-only text when the user cannot edit it", () => {
		setup({ canEditPosition: false, position: "ALA" });
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(screen.getByText("Ala")).toBeInTheDocument();
		expect(screen.getByText("A posição é definida pelo treinador.")).toBeInTheDocument();
	});
});
