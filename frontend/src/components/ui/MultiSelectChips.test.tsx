import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MultiSelectChips } from "./MultiSelectChips";

afterEach(() => {
	cleanup();
});

describe("MultiSelectChips", () => {
	const options = ["S", "M", "L", "XL"];

	it("renders all options as buttons", () => {
		render(<MultiSelectChips options={options} selected={[]} onChange={vi.fn()} />);

		for (const option of options) {
			expect(screen.getByRole("button", { name: option })).toBeInTheDocument();
		}
	});

	it("renders label when provided", () => {
		render(
			<MultiSelectChips options={options} selected={[]} onChange={vi.fn()} label="Tamanhos" />,
		);

		expect(screen.getByText("Tamanhos")).toBeInTheDocument();
	});

	it("marks selected options with aria-pressed=true", () => {
		render(<MultiSelectChips options={options} selected={["M", "L"]} onChange={vi.fn()} />);

		expect(screen.getByRole("button", { name: "S" })).toHaveAttribute("aria-pressed", "false");
		expect(screen.getByRole("button", { name: "M" })).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByRole("button", { name: "L" })).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByRole("button", { name: "XL" })).toHaveAttribute("aria-pressed", "false");
	});

	it("calls onChange with added option when clicking unselected chip", async () => {
		const onChange = vi.fn();
		const user = userEvent.setup();

		render(<MultiSelectChips options={options} selected={["S"]} onChange={onChange} />);

		await user.click(screen.getByRole("button", { name: "M" }));

		expect(onChange).toHaveBeenCalledWith(["S", "M"]);
	});

	it("calls onChange with removed option when clicking selected chip", async () => {
		const onChange = vi.fn();
		const user = userEvent.setup();

		render(<MultiSelectChips options={options} selected={["S", "M", "L"]} onChange={onChange} />);

		await user.click(screen.getByRole("button", { name: "M" }));

		expect(onChange).toHaveBeenCalledWith(["S", "L"]);
	});

	it("does not call onChange when disabled", async () => {
		const onChange = vi.fn();
		const user = userEvent.setup();

		render(
			<MultiSelectChips options={options} selected={[]} onChange={onChange} disabled={true} />,
		);

		await user.click(screen.getByRole("button", { name: "S" }));

		expect(onChange).not.toHaveBeenCalled();
	});

	it("renders buttons as disabled when disabled prop is true", () => {
		render(<MultiSelectChips options={options} selected={[]} onChange={vi.fn()} disabled={true} />);

		for (const option of options) {
			expect(screen.getByRole("button", { name: option })).toBeDisabled();
		}
	});

	it("renders fieldset with legend matching label prop", () => {
		render(
			<MultiSelectChips
				options={options}
				selected={[]}
				onChange={vi.fn()}
				label="Tamanhos disponíveis"
			/>,
		);

		expect(screen.getByText("Tamanhos disponíveis")).toBeInTheDocument();
	});

	it("ticks only the picked options", () => {
		render(<MultiSelectChips options={["S", "M"]} selected={["M"]} onChange={() => {}} />);
		expect(screen.getByRole("button", { name: "M" })).toHaveTextContent("check");
		expect(screen.getByRole("button", { name: "S" })).not.toHaveTextContent("check");
	});
});
