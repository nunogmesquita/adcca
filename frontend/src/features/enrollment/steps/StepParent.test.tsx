import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepParent } from "./StepParent";

afterEach(() => {
	cleanup();
});

function renderStepParent(overrides: Partial<Parameters<typeof StepParent>[0]> = {}) {
	const defaults = {
		name: "",
		setName: vi.fn(),
		email: "",
		setEmail: vi.fn(),
		phone: "",
		setPhone: vi.fn(),
		nif: "",
		setNif: vi.fn(),
		cc: "",
		setCc: vi.fn(),
		ccValidity: "",
		setCcValidity: vi.fn(),
		idDocumentType: "CITIZEN_CARD" as const,
		setIdDocumentType: vi.fn(),
		relation: "",
		setRelation: vi.fn(),
		whatsApp: null,
		setWhatsApp: vi.fn(),
		athleteName: "João",
		athleteGender: "M",
		onBack: vi.fn(),
		onNext: vi.fn(),
	};
	return render(<StepParent {...defaults} {...overrides} />);
}

describe("StepParent", () => {
	it("should render the step title", () => {
		// Given / When
		renderStepParent();

		// Then
		expect(screen.getByText("Dados do/a encarregado/a de educação")).toBeInTheDocument();
	});

	it("should disable continue button when required fields are empty", () => {
		// Given / When
		renderStepParent();

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should enable continue button when all required fields are filled", () => {
		// Given / When
		renderStepParent({
			name: "Maria Silva",
			email: "maria@test.com",
			phone: "912345678",
			relation: "mae",
			whatsApp: true,
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});

	it("should disable continue when email is invalid", () => {
		// Given / When
		renderStepParent({
			name: "Maria Silva",
			email: "invalid-email",
			phone: "912345678",
			relation: "mae",
			whatsApp: true,
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should disable continue when phone is invalid", () => {
		// Given / When
		renderStepParent({
			name: "Maria Silva",
			email: "maria@test.com",
			phone: "123",
			relation: "mae",
			whatsApp: true,
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should show email validation error when email is invalid", () => {
		// Given / When
		renderStepParent({ email: "not-an-email" });

		// Then
		expect(screen.getByText("Email inválido")).toBeInTheDocument();
	});

	it("should show phone validation error when phone is invalid", () => {
		// Given / When
		renderStepParent({ phone: "123" });

		// Then
		expect(screen.getByText("Contacto inválido (9 dígitos, começando por 9)")).toBeInTheDocument();
	});

	it("should show NIF validation error when NIF is invalid", () => {
		// Given / When
		renderStepParent({ nif: "000000000" });

		// Then
		expect(screen.getByText("NIF inválido")).toBeInTheDocument();
	});

	it("should show CC validation error when CC is invalid", () => {
		// Given / When
		renderStepParent({ cc: "invalid" });

		// Then
		expect(screen.getByText("N.º do Cartão de Cidadão inválido")).toBeInTheDocument();
	});

	it("checks a passport number by the passport's rule", () => {
		renderStepParent({ idDocumentType: "PASSPORT", cc: "P4821937" });

		expect(screen.getByRole("radio", { name: "Passaporte" })).toBeChecked();
		expect(screen.getByLabelText("N.º do Passaporte")).toHaveValue("P4821937");
		expect(screen.queryByText(/inválido/)).not.toBeInTheDocument();
	});

	it("should not show validation errors when fields are empty", () => {
		// Given / When
		renderStepParent();

		// Then
		expect(screen.queryByText("Email inválido")).not.toBeInTheDocument();
		expect(
			screen.queryByText("Contacto inválido (9 dígitos, começando por 9)"),
		).not.toBeInTheDocument();
		expect(screen.queryByText("NIF inválido")).not.toBeInTheDocument();
		expect(screen.queryByText("N.º CC inválido")).not.toBeInTheDocument();
	});

	it("should call setWhatsApp when toggling WhatsApp consent", async () => {
		// Given
		const setWhatsApp = vi.fn();
		const user = userEvent.setup();
		renderStepParent({ setWhatsApp });

		// When
		await user.click(screen.getByText("Sim"));

		// Then
		expect(setWhatsApp).toHaveBeenCalledWith(true);
	});

	it("should call onBack when back button is clicked", async () => {
		// Given
		const onBack = vi.fn();
		const user = userEvent.setup();
		renderStepParent({ onBack });

		// When
		await user.click(screen.getByRole("button", { name: "Voltar" }));

		// Then
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	it("should call onNext when continue is clicked and form is valid", async () => {
		// Given
		const onNext = vi.fn();
		const user = userEvent.setup();
		renderStepParent({
			name: "Maria Silva",
			email: "maria@test.com",
			phone: "912345678",
			relation: "mae",
			whatsApp: true,
			onNext,
		});

		// When
		await user.click(screen.getByRole("button", { name: "Continuar" }));

		// Then
		expect(onNext).toHaveBeenCalledTimes(1);
	});

	it("should disable continue when whatsApp is null", () => {
		// Given / When
		renderStepParent({
			name: "Maria Silva",
			email: "maria@test.com",
			phone: "912345678",
			relation: "mae",
			whatsApp: null,
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});
});
