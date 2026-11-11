import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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

function renderStepExtra(overrides: Partial<Parameters<typeof StepExtra>[0]> = {}) {
	const defaults = {
		hasSibling: null,
		setHasSibling: vi.fn(),
		siblingName: "",
		setSiblingName: vi.fn(),
		isCoachChild: null,
		setIsCoachChild: vi.fn(),
		athleteName: "João",
		athleteGender: "M",
		onBack: vi.fn(),
		onNext: vi.fn(),
	};
	return render(<StepExtra {...defaults} {...overrides} />);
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

	it("should call setHasSibling(true) when Sim is clicked for sibling question", async () => {
		// Given
		const setHasSibling = vi.fn();
		const user = userEvent.setup();
		renderStepExtra({ setHasSibling });

		// When
		const simButtons = screen.getAllByText("Sim");
		await user.click(simButtons[0]);

		// Then
		expect(setHasSibling).toHaveBeenCalledWith(true);
	});

	it("should call setIsCoachChild(true) when Sim is clicked for coach question", async () => {
		// Given
		const setIsCoachChild = vi.fn();
		const user = userEvent.setup();
		renderStepExtra({ setIsCoachChild });

		// When
		const simButtons = screen.getAllByText("Sim");
		await user.click(simButtons[1]);

		// Then
		expect(setIsCoachChild).toHaveBeenCalledWith(true);
	});

	it("should use male article for male athlete", () => {
		// Given / When
		renderStepExtra({ athleteName: "Pedro", athleteGender: "M" });

		// Then
		expect(screen.getByText(/O Pedro tem algum/)).toBeInTheDocument();
	});

	it("should use female article for female athlete", () => {
		// Given / When
		renderStepExtra({ athleteName: "Ana", athleteGender: "F" });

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
		const onBack = vi.fn();
		const user = userEvent.setup();
		renderStepExtra({ onBack });

		// When
		await user.click(screen.getByRole("button", { name: "Voltar" }));

		// Then
		expect(onBack).toHaveBeenCalledTimes(1);
	});
});
