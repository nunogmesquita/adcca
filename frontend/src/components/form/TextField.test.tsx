import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TextField } from "./TextField";

afterEach(() => cleanup());

describe("TextField", () => {
	it("labels its input and hands back what is typed", async () => {
		const onChange = vi.fn();
		render(<TextField label="Email" type="email" value="" onChange={onChange} required />);

		const input = screen.getByLabelText("Email");
		expect(input).toHaveAttribute("type", "email");
		expect(input).toBeRequired();
		await userEvent.type(input, "a");
		expect(onChange).toHaveBeenCalledWith("a");
	});

	it("keeps an id the page gives it", () => {
		render(
			<TextField
				id="code"
				label="Código"
				value=""
				onChange={vi.fn()}
				inputClassName="tracking-wide"
			/>,
		);

		expect(screen.getByLabelText("Código")).toHaveAttribute("id", "code");
		expect(screen.getByLabelText("Código")).toHaveClass("form-input", "tracking-wide");
	});
});
