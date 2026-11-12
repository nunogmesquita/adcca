import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeasonPlanDialog } from "./SeasonPlanDialog";

afterEach(cleanup);

describe("SeasonPlanDialog", () => {
	it("saves the period and objectives, with empty dates as null", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		const onClose = vi.fn();
		render(
			<SeasonPlanDialog
				plan={{
					competitiveStart: null,
					competitiveEnd: null,
					objectives: null,
					questions: null,
					blocks: [],
				}}
				onSave={onSave}
				onClose={onClose}
			/>,
		);
		await userEvent.type(screen.getByLabelText(/Objetivos da época/), "Subir de nível");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(onSave).toHaveBeenCalledWith({
			competitiveStart: null,
			competitiveEnd: null,
			objectives: "Subir de nível",
			questions: "",
		});
	});

	it("sets the team's competition with the federation's results link", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		const onSaveCompetition = vi.fn().mockResolvedValue(undefined);
		render(
			<SeasonPlanDialog
				plan={{
					competitiveStart: null,
					competitiveEnd: null,
					objectives: null,
					questions: null,
					blocks: [],
				}}
				onSave={onSave}
				onSaveCompetition={onSaveCompetition}
				onClose={vi.fn()}
			/>,
		);

		await userEvent.type(screen.getByLabelText("Nome da competição"), "Campeonato Distrital");
		await userEvent.type(screen.getByLabelText("Série"), "2");
		await userEvent.type(
			screen.getByLabelText("Resultados no site oficial (FPF)"),
			"https://resultados.fpf.pt/distrital",
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(onSaveCompetition).toHaveBeenCalledWith({
				competitionName: "Campeonato Distrital",
				serie: 2,
				resultsUrl: "https://resultados.fpf.pt/distrital",
			}),
		);
		expect(onSave).toHaveBeenCalled();
	});

	it("refuses a link that is not https, and a link with no competition name", async () => {
		const onSaveCompetition = vi.fn();
		render(
			<SeasonPlanDialog
				plan={{
					competitiveStart: null,
					competitiveEnd: null,
					objectives: null,
					questions: null,
					blocks: [],
				}}
				onSave={vi.fn()}
				onSaveCompetition={onSaveCompetition}
				onClose={vi.fn()}
			/>,
		);

		await userEvent.type(
			screen.getByLabelText("Resultados no site oficial (FPF)"),
			"http://fpf.pt/x",
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Indique um link https válido.");

		await userEvent.clear(screen.getByLabelText("Resultados no site oficial (FPF)"));
		await userEvent.type(
			screen.getByLabelText("Resultados no site oficial (FPF)"),
			"https://fpf.pt/x",
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Indique o nome da competição.");
		expect(onSaveCompetition).not.toHaveBeenCalled();
	});

	it("leaves the competition alone when it did not change", async () => {
		const onSaveCompetition = vi.fn();
		render(
			<SeasonPlanDialog
				plan={{
					competitiveStart: null,
					competitiveEnd: null,
					objectives: null,
					questions: null,
					blocks: [],
				}}
				competition={
					{
						competitionName: "Liga",
						serie: 1,
						resultsUrl: null,
					} as unknown as import("@/api/coachTeams").TeamCompetition
				}
				onSave={vi.fn().mockResolvedValue(undefined)}
				onSaveCompetition={onSaveCompetition}
				onClose={vi.fn()}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(onSaveCompetition).not.toHaveBeenCalled());
	});
});
