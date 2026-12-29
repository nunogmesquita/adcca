import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepChildInfo } from "./StepChildInfo";

afterEach(() => {
	cleanup();
});

function renderStep(value: { childName?: string; childBirthDate?: string } = {}) {
	return render(
		<StepChildInfo
			value={{ childName: "", childBirthDate: "", schoolYear: "", ...value }}
			onChange={vi.fn()}
			onBack={vi.fn()}
			onNext={vi.fn()}
		/>,
	);
}

describe("Colonias StepChildInfo", () => {
	it("should render step title", () => {
		renderStep();
		expect(screen.getByText("Dados da criança")).toBeInTheDocument();
	});

	it("should disable continue when fields empty", () => {
		renderStep();
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should enable continue when name and date filled", () => {
		renderStep({ childName: "Ana", childBirthDate: "2016-03-15" });
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});
});
