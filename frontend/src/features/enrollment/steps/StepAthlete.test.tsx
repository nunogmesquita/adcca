import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActivityGroupResponse } from "@/api/client";
import { StepAthlete } from "./StepAthlete";

afterEach(() => {
	cleanup();
});

const mockActivity: ActivityGroupResponse = {
	sport: "Futsal",
	level: "Petizes",
	levelDisplayName: "Petizes",
	program: "Regular",
	price: 30,
	location: "Pavilhão",
	birthYears: [2016, 2017, 2018],
	schoolYears: ["ANO_1"],
	scheduleOptions: [{ slots: [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }] }],
	note: null,
};

function renderStepAthlete(overrides: Partial<Parameters<typeof StepAthlete>[0]> = {}) {
	const defaults = {
		name: "",
		setName: vi.fn(),
		birthDate: "",
		setBirthDate: vi.fn(),
		schoolYear: "",
		setSchoolYear: vi.fn(),
		gender: "",
		setGender: vi.fn(),
		nif: "",
		setNif: vi.fn(),
		cc: "",
		setCc: vi.fn(),
		ccValidity: "",
		setCcValidity: vi.fn(),
		niss: "",
		setNiss: vi.fn(),
		utente: "",
		setUtente: vi.fn(),
		address: "",
		setAddress: vi.fn(),
		zipCode: "",
		setZipCode: vi.fn(),
		city: "",
		setCity: vi.fn(),
		height: "",
		setHeight: vi.fn(),
		weight: "",
		setWeight: vi.fn(),
		isColegioStudent: null,
		setIsColegioStudent: vi.fn(),
		athletePhone: "",
		setAthletePhone: vi.fn(),
		activities: [mockActivity],
		onBack: vi.fn(),
		onNext: vi.fn(),
	};
	return render(<StepAthlete {...defaults} {...overrides} />);
}

describe("StepAthlete", () => {
	it("should render the step title", () => {
		// Given / When
		renderStepAthlete();

		// Then
		expect(screen.getByText("Dados do/a atleta")).toBeInTheDocument();
	});

	it("should disable continue button when required fields are empty", () => {
		// Given / When
		renderStepAthlete();

		// Then
		expect(screen.getByText("Continuar →")).toHaveAttribute("data-complete", "false");
	});

	it("should enable continue when all required fields are filled", () => {
		// Given / When
		renderStepAthlete({
			name: "João Silva",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isColegioStudent: true,
		});

		// Then
		expect(screen.getByText("Continuar →")).toHaveAttribute("data-complete", "true");
	});

	it("should disable continue when birth year has no matching activities", () => {
		// Given / When
		renderStepAthlete({
			name: "João Silva",
			birthDate: "2010-05-10", // birth year 2010 is not in mockActivity.birthYears
			schoolYear: "ANO_1",
			gender: "M",
			isColegioStudent: true,
		});

		// Then
		expect(screen.getByText("Continuar →")).toHaveAttribute("data-complete", "false");
	});

	it("should show warning when birth date has no matching activities", () => {
		// Given / When
		renderStepAthlete({
			birthDate: "2010-05-10",
		});

		// Then
		expect(
			screen.getByText("Não existem atividades disponíveis para esta data de nascimento."),
		).toBeInTheDocument();
	});

	it("should show NIF validation error when NIF is invalid", () => {
		// Given / When
		renderStepAthlete({ nif: "000000000" });

		// Then
		expect(screen.getByText("NIF inválido")).toBeInTheDocument();
	});

	it("should show CC validation error when CC is invalid", () => {
		// Given / When
		renderStepAthlete({ cc: "invalid" });

		// Then
		expect(screen.getByText("N.º CC inválido")).toBeInTheDocument();
	});

	it("should show phone validation error when phone is invalid", () => {
		// Given / When
		renderStepAthlete({ athletePhone: "123" });

		// Then
		expect(screen.getByText("Contacto inválido (9 dígitos, começando por 9)")).toBeInTheDocument();
	});

	it("should show zip code validation error when zip code is invalid", () => {
		// Given / When
		renderStepAthlete({ zipCode: "1234" });

		// Then
		expect(screen.getByText("Código postal inválido (formato: 0000-000)")).toBeInTheDocument();
	});

	it("should not show validation errors when fields are empty", () => {
		// Given / When
		renderStepAthlete();

		// Then
		expect(screen.queryByText("NIF inválido")).not.toBeInTheDocument();
		expect(screen.queryByText("N.º CC inválido")).not.toBeInTheDocument();
		expect(
			screen.queryByText("Contacto inválido (9 dígitos, começando por 9)"),
		).not.toBeInTheDocument();
	});

	it("should not show NIF error for valid NIF", () => {
		// Given / When
		renderStepAthlete({ nif: "123456789" });

		// Then
		expect(screen.queryByText("NIF inválido")).not.toBeInTheDocument();
	});

	it("should call setIsColegioStudent when colegio toggle is clicked", async () => {
		// Given
		const setIsColegioStudent = vi.fn();
		const user = userEvent.setup();
		renderStepAthlete({ setIsColegioStudent });

		// When
		await user.click(screen.getAllByText("Sim")[0]);

		// Then
		expect(setIsColegioStudent).toHaveBeenCalledWith(true);
	});

	it("should call onBack when back button is clicked", async () => {
		// Given
		const onBack = vi.fn();
		const user = userEvent.setup();
		renderStepAthlete({ onBack });

		// When
		await user.click(screen.getByText("← Voltar"));

		// Then
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	it("should disable continue when NIF is filled but invalid", () => {
		// Given / When: all required fields valid, but an invalid NIF entered
		renderStepAthlete({
			name: "João Silva",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isColegioStudent: true,
			nif: "000000000",
		});

		// Then
		expect(screen.getByText("Continuar →")).toHaveAttribute("data-complete", "false");
	});

	it("should enable continue once an invalid NIF is corrected", () => {
		// Given / When: same required fields, valid NIF
		renderStepAthlete({
			name: "João Silva",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isColegioStudent: true,
			nif: "123456789",
		});

		// Then
		expect(screen.getByText("Continuar →")).toHaveAttribute("data-complete", "true");
	});

	it("should disable continue when NISS is filled but not 11 digits", () => {
		// Given / When
		renderStepAthlete({
			name: "João Silva",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isColegioStudent: true,
			niss: "123",
		});

		// Then
		expect(screen.getByText("Continuar →")).toHaveAttribute("data-complete", "false");
	});

	it("should disable continue when isColegioStudent is null", () => {
		// Given / When
		renderStepAthlete({
			name: "João",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isColegioStudent: null,
		});

		// Then
		expect(screen.getByText("Continuar →")).toHaveAttribute("data-complete", "false");
	});

	it("should render all school year options in the dropdown", () => {
		// Given / When
		renderStepAthlete();

		// Then
		expect(screen.getByText("Verdes")).toBeInTheDocument();
		expect(screen.getByText("1.º Ano Faculdade")).toBeInTheDocument();
	});
});
