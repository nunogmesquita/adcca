import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepParentInfo } from "./StepParentInfo";

afterEach(() => {
	cleanup();
});

function renderStep(overrides: Partial<Parameters<typeof StepParentInfo>[0]> = {}) {
	const defaults = {
		name: "",
		setName: vi.fn(),
		email: "",
		setEmail: vi.fn(),
		phone: "",
		setPhone: vi.fn(),
		onBack: vi.fn(),
		onNext: vi.fn(),
	};
	return render(<StepParentInfo {...defaults} {...overrides} />);
}

describe("StepParentInfo", () => {
	it("should render step title", () => {
		renderStep();
		expect(screen.getByText("Dados do/a Encarregado/a de Educação")).toBeInTheDocument();
	});

	it("should disable continue when fields are empty", () => {
		renderStep();
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should enable continue when all fields valid", () => {
		renderStep({
			name: "Maria Silva",
			email: "maria@test.com",
			phone: "912345678",
		});
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});

	it("should disable continue when email is invalid", () => {
		renderStep({
			name: "Maria",
			email: "bad-email",
			phone: "912345678",
		});
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should show email error when invalid", () => {
		renderStep({ email: "invalid" });
		expect(screen.getByText("Email inválido")).toBeInTheDocument();
	});

	it("should show phone error when invalid", () => {
		renderStep({ phone: "123" });
		expect(screen.getByText("Contacto inválido (9 dígitos, começando por 9)")).toBeInTheDocument();
	});
});
