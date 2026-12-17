import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { PlanVolumeSummary } from "./PlanVolumeSummary";

afterEach(cleanup);

describe("PlanVolumeSummary", () => {
	it("says how many minutes are left to fill", () => {
		render(
			<PlanVolumeSummary
				fit={{ planned: 60, transitions: 4, session: 90, remaining: 30, over: false }}
			/>,
		);
		expect(screen.getByText("60 min planeados de 90 min de treino")).toBeInTheDocument();
		expect(screen.getByText("Faltam 30 min para preencher o treino.")).toBeInTheDocument();
		expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");
	});

	it("explains the time between exercises in a tip", async () => {
		render(
			<PlanVolumeSummary
				fit={{ planned: 60, transitions: 4, session: 90, remaining: 30, over: false }}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: /Tempo entre exercícios/ }));
		expect(await screen.findByText(/Neste plano são 4 min\./)).toBeInTheDocument();
	});

	it("warns when the plan runs over the training", () => {
		render(
			<PlanVolumeSummary
				fit={{ planned: 105, transitions: 4, session: 90, remaining: -15, over: true }}
			/>,
		);
		expect(screen.getByText("O plano passa 15 min do tempo do treino.")).toBeInTheDocument();
		expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "90");
	});

	it("says so when the plan fills the training exactly", () => {
		render(
			<PlanVolumeSummary
				fit={{ planned: 90, transitions: 4, session: 90, remaining: 0, over: false }}
			/>,
		);
		expect(screen.getByText("O plano ocupa o treino todo.")).toBeInTheDocument();
	});
});
