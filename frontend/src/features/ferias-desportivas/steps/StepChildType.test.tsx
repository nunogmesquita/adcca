import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepChildType } from "./StepChildType";

afterEach(() => {
	cleanup();
});

describe("StepChildType", () => {
	it("should render both options", () => {
		render(<StepChildType onSelectExisting={vi.fn()} onSelectNew={vi.fn()} />);

		expect(screen.getByText("Atleta ADCCA")).toBeInTheDocument();
		expect(screen.getByText("Nova criança")).toBeInTheDocument();
	});

	it("should call onSelectExisting when clicking existing athlete", async () => {
		const onSelectExisting = vi.fn();
		const user = userEvent.setup();
		render(<StepChildType onSelectExisting={onSelectExisting} onSelectNew={vi.fn()} />);

		await user.click(screen.getByText("Atleta ADCCA"));

		expect(onSelectExisting).toHaveBeenCalledTimes(1);
	});

	it("should call onSelectNew when clicking new child", async () => {
		const onSelectNew = vi.fn();
		const user = userEvent.setup();
		render(<StepChildType onSelectExisting={vi.fn()} onSelectNew={onSelectNew} />);

		await user.click(screen.getByText("Nova criança"));

		expect(onSelectNew).toHaveBeenCalledTimes(1);
	});
});
