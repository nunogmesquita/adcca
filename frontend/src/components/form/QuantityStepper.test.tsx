import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuantityStepper } from "./QuantityStepper";

afterEach(cleanup);

describe("QuantityStepper", () => {
	it("shows the value and steps it up and down by one", async () => {
		const onChange = vi.fn();
		render(<QuantityStepper label="Mochila" value={3} onChange={onChange} />);

		expect(screen.getByText("3")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Aumentar Mochila" }));
		await userEvent.click(screen.getByRole("button", { name: "Diminuir Mochila" }));

		expect(onChange).toHaveBeenNthCalledWith(1, 4);
		expect(onChange).toHaveBeenNthCalledWith(2, 2);
	});

	it("has buttons big enough to tap", () => {
		render(<QuantityStepper label="Mochila" value={3} onChange={vi.fn()} />);

		expect(screen.getByRole("button", { name: "Aumentar Mochila" })).toHaveClass(
			"pointer-coarse:h-11",
			"pointer-coarse:w-11",
		);
	});

	it("cannot go below the minimum", () => {
		render(<QuantityStepper label="Mochila" value={0} onChange={vi.fn()} />);

		expect(screen.getByRole("button", { name: "Diminuir Mochila" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Aumentar Mochila" })).toBeEnabled();
	});

	it("cannot go above the maximum", () => {
		render(<QuantityStepper label="Mochila" value={10} onChange={vi.fn()} />);

		expect(screen.getByRole("button", { name: "Aumentar Mochila" })).toBeDisabled();
	});

	it("honours a custom range", async () => {
		const onChange = vi.fn();
		render(<QuantityStepper label="Bola" value={1} min={1} max={2} onChange={onChange} />);

		expect(screen.getByRole("button", { name: "Diminuir Bola" })).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "Aumentar Bola" }));
		expect(onChange).toHaveBeenCalledWith(2);
	});
});
