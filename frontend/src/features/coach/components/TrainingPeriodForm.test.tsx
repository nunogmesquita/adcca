import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TrainingPeriodForm } from "./TrainingPeriodForm";

afterEach(cleanup);

function show(onSubmit = vi.fn().mockResolvedValue(undefined)) {
	render(
		<TrainingPeriodForm
			initialStart="2026-09-01"
			initialEnd="2027-07-31"
			submitLabel="Gerar treinos"
			onSubmit={onSubmit}
		/>,
	);
	return onSubmit;
}

describe("TrainingPeriodForm", () => {
	it("starts from the suggested dates and submits them", async () => {
		const onSubmit = show();
		expect(screen.getByLabelText(/Primeiro treino/)).toHaveValue("2026-09-01");
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos" }));
		expect(onSubmit).toHaveBeenCalledWith({ start: "2026-09-01", end: "2027-07-31" });
	});

	it("submits the dates the coach chose", async () => {
		const onSubmit = show();
		const start = screen.getByLabelText(/Primeiro treino/);
		await userEvent.clear(start);
		await userEvent.type(start, "2026-09-14");
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos" }));
		expect(onSubmit).toHaveBeenCalledWith({ start: "2026-09-14", end: "2027-07-31" });
	});

	it("will not submit an end before the start", async () => {
		const onSubmit = show();
		const end = screen.getByLabelText(/Último treino/);
		await userEvent.clear(end);
		await userEvent.type(end, "2026-08-01");
		expect(screen.getByRole("button", { name: "Gerar treinos" })).toBeDisabled();
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("shows why it failed", async () => {
		show(vi.fn().mockRejectedValue(new Error("A equipa não tem horário de treinos.")));
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos" }));
		await waitFor(() =>
			expect(screen.getByText("A equipa não tem horário de treinos.")).toBeInTheDocument(),
		);
	});
});
