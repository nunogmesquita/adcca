import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MetricDialog } from "./MetricDialog";

afterEach(cleanup);

describe("MetricDialog", () => {
	it("needs a name, then adds the test with its unit and direction", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<MetricDialog onSave={onSave} onClose={vi.fn()} />);
		const add = screen.getByRole("button", { name: "Adicionar prova" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome/), " Flexões ");
		await userEvent.type(screen.getByLabelText("Unidade"), "rep");
		await userEvent.click(add);
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({ name: "Flexões", unit: "rep", higherIsBetter: true }),
		);
	});

	it("can say a lower value is better", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<MetricDialog onSave={onSave} onClose={vi.fn()} />);
		await userEvent.type(screen.getByLabelText(/Nome/), "Sprint 30 m");
		await userEvent.click(screen.getByLabelText("Um valor mais alto é melhor"));
		await userEvent.click(screen.getByRole("button", { name: "Adicionar prova" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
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
		await userEvent.click(screen.getByRole("button", { name: "Adicionar prova" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Adicionar prova" })).toBeEnabled();
	});
});
