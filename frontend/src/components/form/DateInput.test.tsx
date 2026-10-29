import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DateInput } from "./DateInput";

afterEach(cleanup);

describe("DateInput", () => {
	it("is a date input limited to four-digit years", () => {
		// When
		render(<DateInput aria-label="Data" />);

		// Then
		const input = screen.getByLabelText("Data");
		expect(input).toHaveAttribute("type", "date");
		expect(input).toHaveAttribute("min", "1900-01-01");
		expect(input).toHaveAttribute("max", "9999-12-31");
	});

	it("lets the caller tighten the range", () => {
		// When
		render(<DateInput aria-label="Data" min="2026-01-01" max="2026-12-31" />);

		// Then
		const input = screen.getByLabelText("Data");
		expect(input).toHaveAttribute("min", "2026-01-01");
		expect(input).toHaveAttribute("max", "2026-12-31");
	});
});
