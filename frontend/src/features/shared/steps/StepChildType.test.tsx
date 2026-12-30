import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepChildType } from "./StepChildType";

afterEach(cleanup);

describe("StepChildType", () => {
	it("tells an athlete from a new child, and goes back", async () => {
		const onChoose = vi.fn();
		const onBack = vi.fn();
		render(<StepChildType onChoose={onChoose} onBack={onBack} />);

		await userEvent.click(screen.getByText("Atleta ADCCA"));
		expect(onChoose).toHaveBeenLastCalledWith(true);

		await userEvent.click(screen.getByText("Nova criança"));
		expect(onChoose).toHaveBeenLastCalledWith(false);

		await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
		expect(onBack).toHaveBeenCalledOnce();
	});
});
