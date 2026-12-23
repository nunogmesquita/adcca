import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MetricDialog } from "./MetricDialog";

afterEach(cleanup);

const NO_WORDS = { purpose: null, steps: null, material: null, expected: null };

describe("MetricDialog", () => {
	it("needs a name, then adds the test with its unit and direction", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<MetricDialog onSave={onSave} onClose={vi.fn()} />);
		const add = screen.getByRole("button", { name: "Criar teste" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome/), " Flexões ");
		await userEvent.type(screen.getByLabelText("Unidade"), "rep");
		await userEvent.click(add);
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				...NO_WORDS,
				name: "Flexões",
				unit: "rep",
				higherIsBetter: true,
			}),
		);
	});

	it("can say a lower value is better", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<MetricDialog onSave={onSave} onClose={vi.fn()} />);
		await userEvent.type(screen.getByLabelText(/Nome/), "Sprint 30 m");
		await userEvent.click(screen.getByLabelText("Um valor mais alto é melhor"));
		await userEvent.click(screen.getByRole("button", { name: "Criar teste" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				...NO_WORDS,
				name: "Sprint 30 m",
				unit: null,
				higherIsBetter: false,
			}),
		);
	});

	it("shows why it could not be added and stays open", async () => {
		const onSave = vi.fn().mockRejectedValue(new Error("Sem ligação"));
		render(<MetricDialog onSave={onSave} onClose={vi.fn()} />);
		await userEvent.type(screen.getByLabelText(/Nome/), "X");
		await userEvent.click(screen.getByRole("button", { name: "Criar teste" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Criar teste" })).toBeEnabled();
	});

	it("changes a test the coach added, with how it is run", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(
			<MetricDialog
				metric={{
					id: "m9",
					code: "CUSTOM_X",
					name: "Flexões",
					unit: "rep",
					higherIsBetter: true,
					builtin: false,
					purpose: "Força",
				}}
				onSave={onSave}
				onClose={vi.fn()}
			/>,
		);
		expect(screen.getByLabelText("O que mede")).toHaveValue("Força");
		await userEvent.type(screen.getByLabelText("Como se faz"), "Deitar{Enter}Empurrar");
		await userEvent.click(screen.getByRole("button", { name: "Guardar teste" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				...NO_WORDS,
				name: "Flexões",
				unit: "rep",
				higherIsBetter: true,
				purpose: "Força",
				steps: "Deitar\nEmpurrar",
			}),
		);
	});
});
