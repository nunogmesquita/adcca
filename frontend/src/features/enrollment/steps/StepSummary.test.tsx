import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_ANSWERS } from "../enrollmentAnswers";
import { StepSummary } from "./StepSummary";

afterEach(cleanup);

function show(over: Partial<React.ComponentProps<typeof StepSummary>> = {}) {
	const actions = { onChange: vi.fn(), onEditStep: vi.fn(), onBack: vi.fn(), onSubmit: vi.fn() };
	render(
		<StepSummary
			answers={EMPTY_ANSWERS}
			submitting={false}
			failure={null}
			{...actions}
			{...over}
		/>,
	);
	return actions;
}

describe("StepSummary review", () => {
	it("shows what was answered, each group with a way back to its step", async () => {
		const { onEditStep } = show({
			answers: {
				...EMPTY_ANSWERS,
				athlete: { ...EMPTY_ANSWERS.athlete, name: "João Silva", schoolYear: "ANO_4" },
				parent: { ...EMPTY_ANSWERS.parent, email: "ana@email.com" },
				selections: [{ sport: "Futsal", level: "PETIZES" }],
			},
		});

		for (const answer of ["Futsal · PETIZES", "João Silva", "ana@email.com"]) {
			expect(screen.getByText(answer)).toBeInTheDocument();
		}
		await userEvent.click(screen.getByRole("button", { name: "Alterar: Atleta" }));
		expect(onEditStep).toHaveBeenCalledWith("athlete");
	});
});

describe("StepSummary declarations", () => {
	it("records the image declaration", async () => {
		const { onChange } = show();
		await userEvent.click(
			screen.getByRole("checkbox", { name: /captação e divulgação de imagens/ }),
		);
		expect(onChange).toHaveBeenCalledWith({ consentImage: true });
	});

	it("waits for the two required declarations before it can be sent", () => {
		show({ answers: { ...EMPTY_ANSWERS, consentCancel: true } });
		expect(screen.getByRole("button", { name: /Submeter/ })).toHaveAttribute(
			"data-complete",
			"false",
		);
		cleanup();
		show({ answers: { ...EMPTY_ANSWERS, consentCancel: true, consentData: true } });
		expect(screen.getByRole("button", { name: /Submeter/ })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});
});

describe("StepSummary field errors", () => {
	it("lists what the server rejected and sends the parent to the step that owns it", async () => {
		const { onEditStep } = show({
			failure: {
				message: "Dados de entrada inválidos",
				fieldErrors: { "athlete.birthDate": "deve ser no passado" },
			},
		});
		expect(screen.getByRole("alert")).toHaveTextContent("Dados de entrada inválidos");
		expect(screen.getByRole("alert")).toHaveTextContent("Data de nascimento: deve ser no passado");
		await userEvent.click(screen.getByRole("button", { name: "Corrigir" }));
		expect(onEditStep).toHaveBeenCalledWith("activities");
	});

	it("shows only the message when there are no field errors", () => {
		show({ failure: { message: "Erro ao submeter inscrição", fieldErrors: {} } });
		expect(screen.queryByRole("button", { name: "Corrigir" })).not.toBeInTheDocument();
	});
});
