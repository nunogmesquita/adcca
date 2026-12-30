import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CampSummaryEnd } from "./CampSummaryEnd";

function show(props: Partial<React.ComponentProps<typeof CampSummaryEnd>> = {}) {
	const handlers = { onObservations: vi.fn(), onBack: vi.fn(), onSubmit: vi.fn() };
	render(
		<CampSummaryEnd observations="" submitting={false} error={null} {...handlers} {...props} />,
	);
	return handlers;
}
const submit = () => screen.getByRole("button", { name: "Confirmar inscrição" });

describe("CampSummaryEnd", () => {
	it("takes the notes and sends the sign-up", () => {
		const { onObservations, onSubmit } = show();
		fireEvent.change(screen.getByLabelText("Observações (opcional)"), {
			target: { value: "Alergia a frutos secos" },
		});
		expect(onObservations).toHaveBeenCalledWith("Alergia a frutos secos");

		fireEvent.click(submit());
		expect(onSubmit).toHaveBeenCalled();
	});

	it("says what went wrong", () => {
		show({ error: "Já não há vagas." });
		expect(screen.getByRole("alert")).toHaveTextContent("Já não há vagas.");
	});

	it("is not sent before the summary is complete", () => {
		const { onSubmit } = show({ ready: false });
		fireEvent.click(submit());
		expect(onSubmit).not.toHaveBeenCalled();
		expect(screen.getByRole("alert")).toBeInTheDocument();
	});
});
