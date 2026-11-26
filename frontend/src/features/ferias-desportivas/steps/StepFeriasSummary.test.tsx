import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepFeriasSummary } from "./StepFeriasSummary";

function Harness({ onSubmit }: Readonly<{ onSubmit: () => void }>) {
	const [healthFit, setHealthFit] = useState(false);
	const [healthNoContraindication, setHealthNoContraindication] = useState(false);
	return (
		<StepFeriasSummary
			childName="Rita"
			childBirthDate="2015-09-10"
			isAdccaAthlete={false}
			parentName="Ana"
			parentEmail="ana@example.com"
			edition={null}
			selectedDays={[]}
			observations=""
			setObservations={() => {}}
			healthFit={healthFit}
			setHealthFit={setHealthFit}
			healthNoContraindication={healthNoContraindication}
			setHealthNoContraindication={setHealthNoContraindication}
			submitting={false}
			submitError={null}
			onBack={() => {}}
			onSubmit={onSubmit}
		/>
	);
}

describe("StepFeriasSummary health declarations", () => {
	afterEach(cleanup);

	it("shows both declarations and only submits once both are ticked", async () => {
		const onSubmit = vi.fn();
		render(<Harness onSubmit={onSubmit} />);

		const fit = screen.getByLabelText(/fisicamente apto/);
		const noContra = screen.getByLabelText(/não tem quaisquer contraindicações/);
		const submit = screen.getByRole("button", { name: "Confirmar inscrição" });

		await userEvent.click(submit);
		await userEvent.click(fit);
		await userEvent.click(submit);
		expect(onSubmit).not.toHaveBeenCalled();

		await userEvent.click(noContra);
		await userEvent.click(submit);
		expect(onSubmit).toHaveBeenCalledOnce();
	});
});
