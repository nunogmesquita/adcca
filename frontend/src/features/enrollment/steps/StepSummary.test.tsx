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
		setConsentPhysical: vi.fn(),
		setConsentParentHeights: vi.fn(),
	};
	render(
		<StepSummary
			consentCancel
			consentData
			consentImage={false}
			consentPhysical={false}
			consentParentHeights={false}
			showPhysicalConsent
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
	it("asks about physical monitoring as an optional declaration, like the image one", async () => {
		const { setConsentPhysical } = show();
		const physical = screen.getByRole("checkbox", {
			name: /testes físicos, carga de treino e lesões/,
		});
		expect(physical).not.toBeRequired();
		await userEvent.click(physical);
		expect(setConsentPhysical).toHaveBeenCalledWith(true);
	});

	it("keeps the image and physical declarations apart", async () => {
		const { setConsentImage, setConsentPhysical } = show();
		await userEvent.click(
			screen.getByRole("checkbox", { name: /captação e divulgação de imagens/ }),
		);
		expect(setConsentImage).toHaveBeenCalledWith(true);
		expect(setConsentPhysical).not.toHaveBeenCalled();
	});

	it("shows a ticked physical declaration as ticked", () => {
		show({ consentPhysical: true });
		expect(screen.getByRole("checkbox", { name: /testes físicos/ })).toBeChecked();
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

describe("StepSummary physical declaration", () => {
	it("is left out for sports that do not record physical data", () => {
		show({ showPhysicalConsent: false });
		expect(screen.queryByRole("checkbox", { name: /testes físicos/ })).toBeNull();
		expect(
			screen.getByRole("checkbox", { name: /captação e divulgação de imagens/ }),
		).toBeVisible();
	});

	it("asks about the parents' heights as its own optional line", async () => {
		const { setConsentParentHeights, setConsentPhysical } = show();
		await userEvent.click(screen.getByRole("checkbox", { name: /altura do pai e da mãe/ }));
		expect(setConsentParentHeights).toHaveBeenCalledWith(true);
		expect(setConsentPhysical).not.toHaveBeenCalled();
	});

	it("does not ask about the parents' heights outside the sports that record physical data", () => {
		show({ showPhysicalConsent: false });
		expect(screen.queryByRole("checkbox", { name: /altura do pai e da mãe/ })).toBeNull();
	});
});
