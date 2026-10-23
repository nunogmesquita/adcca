import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FormField, REQUIRED_MARK } from "./FormField";

afterEach(cleanup);

afterEach(cleanup);

function show(optional: boolean) {
	render(
		<FormField label="Nome" optional={optional}>
			{(control) => <input {...control} />}
		</FormField>,
	);
}

describe("FormField", () => {
	it("marks a required field with an asterisk and never writes 'opcional'", () => {
		show(false);
		const label = screen.getByText("Nome");
		expect(label.className).toContain(REQUIRED_MARK);
		expect(screen.getByLabelText("Nome")).toBeRequired();
		expect(screen.queryByText(/opcional/)).toBeNull();
	});

	it("leaves an optional field unmarked", () => {
		show(true);
		expect(screen.getByText("Nome").className).not.toContain(REQUIRED_MARK);
		expect(screen.getByLabelText("Nome")).not.toBeRequired();
	});
});
