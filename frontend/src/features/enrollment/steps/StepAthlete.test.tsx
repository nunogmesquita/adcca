import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AthleteAnswers, EMPTY_ANSWERS } from "../enrollmentAnswers";
import { StepAthlete } from "./StepAthlete";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchActiveSeason: vi.fn().mockRejectedValue(new Error("not under test")),
}));

afterEach(() => {
	cleanup();
});

function renderStepAthlete(answers: Partial<AthleteAnswers> = {}) {
	const actions = { onChange: vi.fn(), onBack: vi.fn(), onNext: vi.fn() };
	render(
		<StepAthlete
			value={{ ...EMPTY_ANSWERS.athlete, isEducatorChild: false, ...answers }}
			documentOnFile={null}
			{...actions}
		/>,
	);
	return actions;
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
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should enable continue when all required fields are filled", () => {
		// Given / When
		renderStepAthlete({
			name: "João Silva",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isCaldinhasStudent: true,
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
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
		expect(screen.getByText("N.º do Cartão de Cidadão inválido")).toBeInTheDocument();
	});

	it("should show phone validation error when phone is invalid", () => {
		// Given / When
		renderStepAthlete({ phone: "123" });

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

	it.each([
		["Colégio", 0, { isCaldinhasStudent: true }],
		["educator", 1, { isEducatorChild: true }],
	])("should record a Sim to the %s question", async (_question, position, change) => {
		const { onChange } = renderStepAthlete();

		await userEvent.click(screen.getAllByText("Sim")[position] as HTMLElement);

		expect(onChange).toHaveBeenCalledWith(change);
	});

	it("should call onBack when back button is clicked", async () => {
		// Given
		const { onBack } = renderStepAthlete();

		// When
		await userEvent.click(screen.getByRole("button", { name: "Voltar" }));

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
			isCaldinhasStudent: true,
			nif: "000000000",
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should enable continue once an invalid NIF is corrected", () => {
		// Given / When: same required fields, valid NIF
		renderStepAthlete({
			name: "João Silva",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isCaldinhasStudent: true,
			nif: "123456789",
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});

	it("should disable continue when the Colégio question is unanswered", () => {
		// Given / When
		renderStepAthlete({
			name: "João",
			birthDate: "2017-05-10",
			schoolYear: "ANO_1",
			gender: "M",
			isCaldinhasStudent: null,
		});

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it.each([
		["postal code", { zipCode: "1234" }],
		["phone", { phone: "123" }],
	])("will not continue on an invalid %s", async (_field, invalid) => {
		const { onNext } = renderStepAthlete({
			name: "Ana",
			gender: "F",
			isCaldinhasStudent: false,
			...invalid,
		});

		await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
		expect(onNext).not.toHaveBeenCalled();
	});
});
