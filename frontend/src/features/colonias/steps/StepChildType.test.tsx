import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepChildType } from "./StepChildType";

afterEach(() => {
	cleanup();
});

describe("Colonias StepChildType", () => {
	it("should render both options", () => {
		render(<StepChildType onSelectExisting={vi.fn()} onSelectNew={vi.fn()} />);
		expect(screen.getByText("Atleta ADCCA")).toBeInTheDocument();
		expect(screen.getByText("Nova criança")).toBeInTheDocument();
	});

	it("should call onSelectExisting", async () => {
		const fn = vi.fn();
		const user = userEvent.setup();
		render(<StepChildType onSelectExisting={fn} onSelectNew={vi.fn()} />);
		await user.click(screen.getByText("Atleta ADCCA"));
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it("should call onSelectNew", async () => {
		const fn = vi.fn();
		const user = userEvent.setup();
		render(<StepChildType onSelectExisting={vi.fn()} onSelectNew={fn} />);
		await user.click(screen.getByText("Nova criança"));
		expect(fn).toHaveBeenCalledTimes(1);
	});
});
