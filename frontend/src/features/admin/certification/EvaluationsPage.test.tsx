import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EvaluationsPage } from "./EvaluationsPage";
import { evaluatedPlayer, evaluation, teamEvaluations } from "./testData";

const api = vi.hoisted(() => ({ fetchEvaluations: vi.fn(), saveEvaluations: vi.fn() }));
vi.mock("@/api/certification", () => api);

beforeEach(() => {
	vi.resetAllMocks();
	api.fetchEvaluations.mockResolvedValue(teamEvaluations());
	api.saveEvaluations.mockResolvedValue(teamEvaluations());
});
afterEach(cleanup);

const open = async () => {
	render(
		<MemoryRouter initialEntries={["/admin/certificacao/equipas/t1/avaliacao"]}>
			<Routes>
				<Route path="/admin/certificacao/equipas/:teamId/avaliacao" element={<EvaluationsPage />} />
			</Routes>
		</MemoryRouter>,
	);
	await screen.findByText(/Iniciados A, 2026\/2027/);
};
const rating = (group: string, value: string) => {
	const fieldset = screen.getByRole("group", { name: group });
	return Array.from(fieldset.querySelectorAll("button")).find(
		(b) => b.textContent === value,
	) as HTMLButtonElement;
};

describe("EvaluationsPage", () => {
	it("saves only the players rated, each round apart", async () => {
		await open();
		await userEvent.click(rating("Empenho de Ana Sousa", "5"));
		await userEvent.click(screen.getByRole("radio", { name: "2.ª avaliação" }));
		expect(rating("Empenho de Ana Sousa", "5").getAttribute("aria-pressed")).toBe("false");
		await userEvent.click(rating("Respeito de Rui Dias", "3"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		await waitFor(() => expect(api.saveEvaluations).toHaveBeenCalledTimes(2));
		expect(api.saveEvaluations).toHaveBeenNthCalledWith(1, "t1", 1, [
			expect.objectContaining({ athleteId: "a1", commitment: 5, respect: null }),
		]);
		expect(api.saveEvaluations).toHaveBeenNthCalledWith(2, "t1", 2, [
			expect.objectContaining({ athleteId: "a2", respect: 3 }),
		]);
		await waitFor(() => expect(screen.queryByText("Tem alterações por guardar.")).toBeNull());
	});

	it("keeps what was filled in when saving fails", async () => {
		api.saveEvaluations.mockRejectedValue(new Error("Sem ligação"));
		await open();
		await userEvent.click(rating("Empenho de Ana Sousa", "4"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByText("Sem ligação")).toBeTruthy();
		expect(rating("Empenho de Ana Sousa", "4").getAttribute("aria-pressed")).toBe("true");
	});

	it("rates the performance only where it is asked", async () => {
		api.fetchEvaluations.mockResolvedValue(
			teamEvaluations({
				withPerformance: false,
				players: [evaluatedPlayer({ rounds: { 1: evaluation() } })],
			}),
		);
		await open();
		expect(screen.queryByRole("group", { name: "Rendimento de Ana Sousa" })).toBeNull();
		expect(screen.getByDisplayValue("Muito empenhada")).toBeTruthy();
	});
});
