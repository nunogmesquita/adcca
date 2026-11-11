import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepSummary } from "./StepSummary";

afterEach(cleanup);

function show(over: Partial<React.ComponentProps<typeof StepSummary>> = {}) {
	const setters = {
		setConsentCancel: vi.fn(),
		setConsentData: vi.fn(),
		setConsentImage: vi.fn(),
	};
	render(
		<StepSummary
			consentCancel
			consentData
			consentImage={false}
			observations=""
			setObservations={vi.fn()}
			submitting={false}
			submitError={null}
			onSubmit={vi.fn()}
			onBack={vi.fn()}
			{...setters}
			{...over}
		/>,
	);
	return setters;
}

describe("StepSummary declarations", () => {
	it("records the image declaration", async () => {
		const { setConsentImage } = show();
		await userEvent.click(
			screen.getByRole("checkbox", { name: /captação e divulgação de imagens/ }),
		);
		expect(setConsentImage).toHaveBeenCalledWith(true);
	});
});

describe("StepSummary field errors", () => {
	it("lists what the server rejected and sends the parent to the step that owns it", async () => {
		const onFixStep = vi.fn();
		show({
			submitError: "Dados de entrada inválidos",
			fieldErrors: { "athlete.birthDate": "deve ser no passado" },
			onFixStep,
		});
		expect(screen.getByRole("alert")).toHaveTextContent("Dados de entrada inválidos");
		expect(screen.getByText("Data de nascimento")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Corrigir" }));
		expect(onFixStep).toHaveBeenCalledWith("activities");
	});

	it("shows only the message when there are no field errors", () => {
		show({ submitError: "Erro ao submeter inscrição" });
		expect(screen.queryByRole("button", { name: "Corrigir" })).not.toBeInTheDocument();
	});
});
