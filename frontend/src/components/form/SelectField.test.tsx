import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectField } from "./SelectField";

afterEach(cleanup);

const levels = [
	{ value: "a", label: "Infantis" },
	{ value: "b", label: "Iniciados (cheio)", disabled: true },
];

describe("SelectField", () => {
	it("reports the option picked", async () => {
		const onChange = vi.fn();
		render(<SelectField label="Escalão" value="" options={levels} onChange={onChange} nullable />);

		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Escalão" }), "Infantis");

		expect(onChange).toHaveBeenCalledWith("a");
	});

	it("shows an option that cannot be picked", async () => {
		const onChange = vi.fn();
		render(<SelectField label="Escalão" value="a" options={levels} onChange={onChange} />);

		expect(screen.getByRole("option", { name: "Iniciados (cheio)" })).toBeDisabled();
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Escalão" }), "b");
		expect(onChange).not.toHaveBeenCalled();
	});

	it("shows the label of the value when not editing", () => {
		render(
			<SelectField label="Escalão" value="a" options={levels} onChange={vi.fn()} editing={false} />,
		);

		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(screen.getByText("Infantis")).toBeInTheDocument();
	});
});
