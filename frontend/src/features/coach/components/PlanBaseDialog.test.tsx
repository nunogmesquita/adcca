import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { PlanBaseDialog } from "./PlanBaseDialog";

afterEach(cleanup);

it("offers trainings first and templates beside them, warning that the plan is replaced", async () => {
	const loadTemplates = vi.fn().mockResolvedValue([]);
	render(
		<PlanBaseDialog
			teamId="t1"
			eventId="e1"
			loadTeams={vi.fn().mockResolvedValue([])}
			loadTrainings={vi.fn()}
			onUseTraining={vi.fn()}
			loadTemplates={loadTemplates}
			canDeleteTemplate={() => false}
			onUseTemplate={vi.fn()}
			onDeleteTemplate={vi.fn()}
			onClose={vi.fn()}
		/>,
	);
	expect(screen.getByRole("radio", { name: "Treinos" })).toBeChecked();
	expect(screen.getByText(/Só fica guardado quando carregar em Guardar plano/)).toBeInTheDocument();
	expect(loadTemplates).not.toHaveBeenCalled();
	await userEvent.click(screen.getByRole("radio", { name: "Modelos" }));
	expect(await screen.findByText(/Ainda não há modelos/)).toBeInTheDocument();
});
