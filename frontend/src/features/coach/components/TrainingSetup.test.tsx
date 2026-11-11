import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TrainingSetup } from "./TrainingSetup";

afterEach(cleanup);

describe("TrainingSetup", () => {
	it("says when the trainings run and asks for nothing but the go-ahead", async () => {
		const onGenerate = vi.fn().mockResolvedValue(undefined);
		render(<TrainingSetup start="2026-10-13" end="2027-07-31" onGenerate={onGenerate} />);
		expect(screen.getByText(/13\/10\/2026/)).toHaveTextContent("31/07/2027");
		expect(screen.queryByLabelText(/treino/i)).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos" }));
		expect(onGenerate).toHaveBeenCalledOnce();
	});

	it("shows why generating failed and lets the coach try again", async () => {
		render(
			<TrainingSetup
				start="2026-10-13"
				end="2027-07-31"
				onGenerate={vi.fn().mockRejectedValue(new Error("A equipa não tem horário de treinos."))}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos" }));
		expect(await screen.findByText("A equipa não tem horário de treinos.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Gerar treinos" })).toBeEnabled();
	});
});
