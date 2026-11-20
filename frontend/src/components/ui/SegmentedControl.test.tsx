import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "./SegmentedControl";

afterEach(cleanup);

const options = [
	{ value: "called", label: "Convocados" },
	{ value: "available", label: "Disponíveis" },
] as const;

describe("SegmentedControl", () => {
	it("is a named radio group with the current mode checked", () => {
		render(
			<SegmentedControl
				legend="Mostrar"
				name="m"
				options={options}
				value="called"
				onChange={vi.fn()}
			/>,
		);
		expect(screen.getByRole("group", { name: "Mostrar" })).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "Convocados" })).toBeChecked();
	});

	it("switches mode on click", async () => {
		const onChange = vi.fn();
		render(
			<SegmentedControl
				legend="Mostrar"
				name="m"
				options={options}
				value="called"
				onChange={onChange}
			/>,
		);
		await userEvent.click(screen.getByText("Disponíveis"));
		expect(onChange).toHaveBeenLastCalledWith("available");
	});
});
