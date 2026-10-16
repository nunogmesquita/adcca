import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RosterEntryFields } from "./RosterEntryFields";

function setup(props: Partial<React.ComponentProps<typeof RosterEntryFields>> = {}) {
	const onJerseyNumberChange = vi.fn();
	const onPositionChange = vi.fn();
	render(
		<RosterEntryFields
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
});
