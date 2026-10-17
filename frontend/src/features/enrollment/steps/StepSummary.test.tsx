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
	};
	render(
		<StepSummary
			consentCancel
			consentData
			consentImage={false}
			consentPhysical={false}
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
			name: /testes físicos, a carga de treino e as lesões/,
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
