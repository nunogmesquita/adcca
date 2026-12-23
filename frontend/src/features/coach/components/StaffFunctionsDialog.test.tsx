import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StaffFunctionsDialog } from "./StaffFunctionsDialog";

afterEach(cleanup);

function show(onSave = vi.fn().mockResolvedValue(undefined)) {
	render(
		<StaffFunctionsDialog
			name="Rui Costa"
			initial={[{ function: "DELEGADO", label: null }]}
			onSave={onSave}
			onClose={vi.fn()}
		/>,
	);
	return onSave;
}

describe("StaffFunctionsDialog", () => {
	it("names the person and starts from their current functions", () => {
		show();
		expect(screen.getByText("Funções de Rui Costa")).toBeInTheDocument();
		expect(screen.getByRole("checkbox", { name: "Delegado" })).toBeChecked();
	});

	it("saves the new set of functions", async () => {
		const onSave = show();
		await userEvent.click(screen.getByLabelText("Analista"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar funções" }));
		expect(onSave).toHaveBeenCalledWith([
			{ function: "DELEGADO", label: null },
			{ function: "ANALISTA", label: null },
		]);
	});

	it("will not save with no function", async () => {
		show();
		await userEvent.click(screen.getByRole("checkbox", { name: "Delegado" }));
		expect(screen.getByRole("button", { name: "Guardar funções" })).toBeDisabled();
	});

	it("shows the server's reason and stays open when saving fails", async () => {
		show(vi.fn().mockRejectedValue(new Error("Não foi possível guardar")));
		await userEvent.click(screen.getByRole("button", { name: "Guardar funções" }));
		await waitFor(() => expect(screen.getByText("Não foi possível guardar")).toBeInTheDocument());
		expect(screen.getByText("Funções de Rui Costa")).toBeInTheDocument();
	});
});
