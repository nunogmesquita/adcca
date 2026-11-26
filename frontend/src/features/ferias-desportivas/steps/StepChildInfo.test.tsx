import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepChildInfo } from "./StepChildInfo";

afterEach(() => {
	cleanup();
});

function renderStep(overrides: Partial<Parameters<typeof StepChildInfo>[0]> = {}) {
	const defaults = {
		childName: "",
		setChildName: vi.fn(),
		childBirthDate: "",
		setChildBirthDate: vi.fn(),
		childNif: "",
		setChildNif: vi.fn(),
		onBack: vi.fn(),
		onNext: vi.fn(),
	};
	return render(<StepChildInfo {...defaults} {...overrides} />);
}

describe("StepChildInfo", () => {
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

	it("should stay incomplete without a valid NIF", () => {
		renderStep({ childName: "João", childBirthDate: "2015-03-10", childNif: "123456780" });
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
		expect(screen.getByText("NIF inválido")).toBeInTheDocument();
	});

	it("should enable continue when name, date and NIF filled", () => {
		renderStep({ childName: "João", childBirthDate: "2015-03-10", childNif: "123456789" });
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});
});
