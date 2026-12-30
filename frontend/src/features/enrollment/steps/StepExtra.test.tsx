import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AthleteAnswers, EMPTY_ANSWERS, type EnrollmentAnswers } from "../enrollmentAnswers";
import { StepExtra } from "./StepExtra";

vi.mock("@/hooks/useSchedulesContent", () => ({
	useSchedulesContent: () => ({
		content: { siblingDiscount: 15, multiActivityDiscount: 10, infoItems: [] },
		loading: false,
	}),
}));

afterEach(() => {
	cleanup();
});

function renderStepExtra(
	answers: Partial<EnrollmentAnswers> = {},
	athlete: Partial<AthleteAnswers> = {},
) {
	const actions = { onChange: vi.fn(), onBack: vi.fn(), onNext: vi.fn() };
	render(
		<StepExtra
			answers={{
				...EMPTY_ANSWERS,
				...answers,
				athlete: { ...EMPTY_ANSWERS.athlete, name: "João", gender: "M", ...athlete },
			}}
			{...actions}
		/>,
	);
	return actions;
}

describe("StepExtra", () => {
	it("should render the step title", () => {
		// Given / When
		renderStepExtra();

		// Then
		expect(screen.getByText("Mais informação")).toBeInTheDocument();
	});

	it("should disable continue button when no selections are made", () => {
		// Given / When
		renderStepExtra();

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should enable continue when both questions are answered", () => {
		// Given / When
		renderStepExtra({ hasSibling: false, isCoachChild: false });

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});

	it("should disable continue when only hasSibling is answered", () => {
		// Given / When
		renderStepExtra({ hasSibling: true, isCoachChild: null });

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should disable continue when only isCoachChild is answered", () => {
		// Given / When
		renderStepExtra({ hasSibling: null, isCoachChild: false });

		// Then
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it.each([
		["sibling", 0, { hasSibling: true }],
		["coach", 1, { isCoachChild: true }],
	])("should record a Sim to the %s question", async (_question, position, change) => {
		const { onChange } = renderStepExtra();

		await userEvent.click(screen.getAllByText("Sim")[position] as HTMLElement);

		expect(onChange).toHaveBeenCalledWith(change);
	});

	it("should use male article for male athlete", () => {
		// Given / When
		renderStepExtra({}, { name: "Pedro", gender: "M" });

		// Then
		expect(screen.getByText(/O Pedro tem algum/)).toBeInTheDocument();
	});

	it("should use female article for female athlete", () => {
		// Given / When
		renderStepExtra({}, { name: "Ana", gender: "F" });

		// Then
		expect(screen.getByText(/A Ana tem algum/)).toBeInTheDocument();
	});

	it("should show the sibling discount set by the club", () => {
		// Given / When
		renderStepExtra();

		// Then
		expect(screen.getByText(/Desconto de 15% para irmãos/)).toBeInTheDocument();
	});

	it("should call onBack when back button is clicked", async () => {
		// Given
		const { onBack } = renderStepExtra();

		// When
		await userEvent.click(screen.getByRole("button", { name: "Voltar" }));

		// Then
		expect(onBack).toHaveBeenCalledTimes(1);
	});
});
