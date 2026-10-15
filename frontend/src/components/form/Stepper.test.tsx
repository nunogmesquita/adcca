import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Stepper } from "./Stepper";

afterEach(() => {
	cleanup();
});

const STEPS = [
	{ key: "activities", label: "Atividades" },
	{ key: "athlete", label: "Atleta" },
	{ key: "parent", label: "Enc. educação" },
] as const;

describe("Stepper", () => {
	it("marks the current step and says where the visitor is", () => {
		render(<Stepper steps={STEPS} current="athlete" />);

		const items = screen.getAllByRole("listitem");
		expect(items[1]).toHaveAttribute("aria-current", "step");
		expect(screen.getByRole("navigation", { name: "Progresso" })).toBeInTheDocument();
		expect(screen.getByText("Passo 2 de 3")).toBeInTheDocument();
	});

	it("lets the visitor go back to reached steps only", async () => {
		const user = userEvent.setup();
		const onStepClick = vi.fn();
		render(<Stepper steps={STEPS} current="athlete" onStepClick={onStepClick} />);

		const buttons = screen.getAllByRole("button");
		expect(buttons).toHaveLength(1);
		await user.click(buttons[0] as HTMLElement);
		expect(onStepClick).toHaveBeenCalledWith("activities");
	});

	it("allows jumping forward to a step already reached", () => {
		render(<Stepper steps={STEPS} current="activities" maxReachedIdx={2} onStepClick={vi.fn()} />);

		expect(screen.getAllByRole("button")).toHaveLength(2);
	});
});
