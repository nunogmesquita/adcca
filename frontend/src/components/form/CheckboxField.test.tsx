import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CheckboxField } from "./CheckboxField";

afterEach(cleanup);

describe("CheckboxField", () => {
	it("reports the new value when ticked", async () => {
		const onChange = vi.fn();
		render(<CheckboxField label="Irmão" checked={false} onChange={onChange} />);

		await userEvent.click(screen.getByLabelText("Irmão"));

		expect(onChange).toHaveBeenCalledWith(true);
	});

	it("shows a disabled choice as it is, without letting it change", async () => {
		const onChange = vi.fn();
		render(<CheckboxField label="Irmão" checked disabled onChange={onChange} />);

		const box = screen.getByLabelText("Irmão");
		expect(box).toBeChecked();
		expect(box).toBeDisabled();
		await userEvent.click(box);
		expect(onChange).not.toHaveBeenCalled();
	});

	it("shows yes or no when not editing", () => {
		render(<CheckboxField label="Irmão" checked editing={false} onChange={vi.fn()} />);
		expect(screen.getByText("Sim")).toBeInTheDocument();
	});
});
