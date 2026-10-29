import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NumberInput } from "./NumberInput";

afterEach(cleanup);

function Controlled({
	initial,
	min,
	max,
	onChange,
}: Readonly<{ initial: number; min?: number; max?: number; onChange?: (v: number) => void }>) {
	const [value, setValue] = useState(initial);
	return (
		<NumberInput
			aria-label="Dias"
			value={value}
			min={min}
			max={max}
			onChange={(v) => {
				setValue(v);
				onChange?.(v);
			}}
		/>
	);
}

describe("NumberInput", () => {
	it("shows 1, not 01, when 1 is typed over a 0", () => {
		// Given
		render(<Controlled initial={0} />);
		const input = screen.getByLabelText("Dias");

		// When: the browser reports "01" after the 1 is typed after the 0
		fireEvent.change(input, { target: { value: "01" } });

		// Then
		expect(input).toHaveValue(1);
		expect((input as HTMLInputElement).value).toBe("1");
	});

	it("steps in whole units by default", () => {
		// When
		render(<Controlled initial={10} />);

		// Then
		expect(screen.getByLabelText("Dias")).toHaveAttribute("step", "1");
	});

	it("allows emptying the field while editing, and restores the last value on blur", () => {
		// Given
		const onChange = vi.fn();
		render(<Controlled initial={15} onChange={onChange} />);
		const input = screen.getByLabelText("Dias") as HTMLInputElement;

		// When
		fireEvent.change(input, { target: { value: "" } });

		// Then
		expect(input.value).toBe("");
		expect(onChange).not.toHaveBeenCalled();

		// When
		fireEvent.blur(input);

		// Then
		expect(input.value).toBe("15");
	});

	it("clamps to max on blur and while typing", () => {
		// Given
		const onChange = vi.fn();
		render(<Controlled initial={10} min={0} max={100} onChange={onChange} />);
		const input = screen.getByLabelText("Dias") as HTMLInputElement;

		// When
		fireEvent.change(input, { target: { value: "150" } });

		// Then: the parent never sees more than max
		expect(onChange).toHaveBeenLastCalledWith(100);

		// When
		fireEvent.blur(input);

		// Then
		expect(input.value).toBe("100");
	});

	it("raises a value below min on blur", () => {
		// Given
		render(<Controlled initial={10} min={1} max={28} />);
		const input = screen.getByLabelText("Dias") as HTMLInputElement;

		// When
		fireEvent.change(input, { target: { value: "0" } });
		fireEvent.blur(input);

		// Then
		expect(input.value).toBe("1");
	});

	it("follows a new value from the parent", () => {
		// Given
		const { rerender } = render(<NumberInput aria-label="Dias" value={5} onChange={vi.fn()} />);

		// When
		rerender(<NumberInput aria-label="Dias" value={9} onChange={vi.fn()} />);

		// Then
		expect(screen.getByLabelText("Dias")).toHaveValue(9);
	});
});
