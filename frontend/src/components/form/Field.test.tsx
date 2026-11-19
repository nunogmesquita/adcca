import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field } from "./Field";

afterEach(() => {
	cleanup();
});

describe("Field", () => {
	it("should render label and input in editing mode", () => {
		// Given / When
		render(<Field label="Nome" value="" onChange={() => {}} />);

		// Then
		expect(screen.getByLabelText(/Nome/)).toBeInTheDocument();
	});

	it("should show required marker when required prop is true", () => {
		// Given / When
		render(<Field label="Email" value="" onChange={() => {}} required />);

		// Then
		expect(screen.getByText("*")).toBeInTheDocument();
	});

	it("should call onChange when user types", async () => {
		// Given
		const onChange = vi.fn();
		const user = userEvent.setup();
		render(<Field label="Nome" value="" onChange={onChange} />);

		// When
		await user.type(screen.getByLabelText(/Nome/), "A");

		// Then
		expect(onChange).toHaveBeenCalledWith("A");
	});

	it("should strip non-digits when digitsOnly is true", async () => {
		// Given
		const onChange = vi.fn();
		const user = userEvent.setup();
		render(<Field label="Phone" value="" onChange={onChange} digitsOnly />);

		// When
		await user.type(screen.getByLabelText(/Phone/), "a1b2");

		// Then
		const digitCalls = onChange.mock.calls.map((c) => c[0]);
		// Only digits should reach onChange
		expect(digitCalls).toEqual(["", "1", "", "2"]);
	});

	it("should show error message when validate returns false", () => {
		// Given / When
		render(
			<Field
				label="NIF"
				value="invalid"
				onChange={() => {}}
				validate={() => false}
				errorMessage="NIF inválido"
			/>,
		);

		// Then
		expect(screen.getByText("NIF inválido")).toBeInTheDocument();
	});

	it("should not show error message when value is empty", () => {
		// Given / When
		render(
			<Field
				label="NIF"
				value=""
				onChange={() => {}}
				validate={() => false}
				errorMessage="NIF inválido"
			/>,
		);

		// Then
		expect(screen.queryByText("NIF inválido")).not.toBeInTheDocument();
	});

	it("should not show error message when validate returns true", () => {
		// Given / When
		render(
			<Field
				label="NIF"
				value="123456789"
				onChange={() => {}}
				validate={() => true}
				errorMessage="NIF inválido"
			/>,
		);

		// Then
		expect(screen.queryByText("NIF inválido")).not.toBeInTheDocument();
	});

	it("should render read-only display when editing is false", () => {
		// Given / When
		render(<Field label="Nome" value="João Silva" onChange={() => {}} editing={false} />);

		// Then
		expect(screen.getByText("João Silva")).toBeInTheDocument();
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
	});

	it("should render dash when editing is false and value is empty", () => {
		// Given / When
		render(<Field label="Nome" value="" onChange={() => {}} editing={false} />);

		// Then
		expect(screen.getByText("\u2014")).toBeInTheDocument();
	});

	it("should format date for display when editing is false and type is date", () => {
		// Given / When
		render(
			<Field
				label="Nascimento"
				value="2010-05-15"
				type="date"
				onChange={() => {}}
				editing={false}
			/>,
		);

		// Then
		expect(screen.getByText("15/05/2010")).toBeInTheDocument();
	});

	it("should apply red border class when validation fails", () => {
		// Given / When
		render(
			<Field
				label="CC"
				value="invalid"
				onChange={() => {}}
				validate={() => false}
				errorMessage="CC inválido"
			/>,
		);

		// Then
		const input = screen.getByLabelText(/CC/);
		expect(input.className).toContain("border-status-danger-text");
	});
});

describe("Field date bounds", () => {
	it("limits a date to four-digit years by default", () => {
		// When
		render(<Field label="Validade CC" type="date" value="" onChange={() => {}} />);

		// Then
		const input = screen.getByLabelText(/Validade CC/);
		expect(input).toHaveAttribute("min", "1900-01-01");
		expect(input).toHaveAttribute("max", "9999-12-31");
	});

	it("keeps a max given by the caller", () => {
		// When
		render(<Field label="Nascimento" type="date" value="" max="2026-10-28" onChange={() => {}} />);

		// Then
		expect(screen.getByLabelText(/Nascimento/)).toHaveAttribute("max", "2026-10-28");
	});

	it("puts no date bounds on other inputs", () => {
		// When
		render(<Field label="Nome" value="" onChange={() => {}} />);

		// Then
		expect(screen.getByLabelText(/Nome/)).not.toHaveAttribute("max");
	});

	it("shows the postal code shape and puts the dash in by itself", async () => {
		// Given
		const onChange = vi.fn();
		render(<Field label="Código postal" value="" onChange={onChange} zipCode />);
		const input = screen.getByLabelText("Código postal");

		// When
		await userEvent.type(input, "5");

		// Then
		expect(input).toHaveAttribute("placeholder", "____-___");
		expect(onChange).toHaveBeenCalledWith("5");
	});

	it("formats a pasted postal code", async () => {
		// Given
		const onChange = vi.fn();
		render(<Field label="Código postal" value="" onChange={onChange} zipCode />);

		// When
		await userEvent.click(screen.getByLabelText("Código postal"));
		await userEvent.paste("4700123");

		// Then
		expect(onChange).toHaveBeenLastCalledWith("4700-123");
	});
});
