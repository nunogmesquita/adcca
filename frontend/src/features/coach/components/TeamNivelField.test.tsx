import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TeamNivelField } from "./TeamNivelField";

const api = vi.hoisted(() => ({ updateTeamNivel: vi.fn() }));
vi.mock("@/api/coachTeams", () => api);

afterEach(() => {
	cleanup();
	api.updateTeamNivel.mockReset();
});

describe("TeamNivelField", () => {
	it("shows the team's level", () => {
		render(<TeamNivelField teamId="t1" nivel="INTERMEDIARIO" onChange={vi.fn()} />);
		expect(screen.getByRole("combobox", { name: /Nível de desempenho/ })).toHaveValue(
			"INTERMEDIARIO",
		);
	});

	it("saves a new level and hands back what the server kept", async () => {
		api.updateTeamNivel.mockResolvedValue({ nivel: "ELEMENTAR" });
		const onChange = vi.fn();
		render(<TeamNivelField teamId="t1" nivel="INTERMEDIARIO" onChange={onChange} />);
		await userEvent.selectOptions(screen.getByRole("combobox"), "ELEMENTAR");
		await waitFor(() => expect(onChange).toHaveBeenCalledWith("ELEMENTAR"));
		expect(api.updateTeamNivel).toHaveBeenCalledWith("t1", "ELEMENTAR");
	});

	it("shows why saving failed", async () => {
		api.updateTeamNivel.mockRejectedValue(new Error("Sem ligação"));
		render(<TeamNivelField teamId="t1" nivel="BASICO" onChange={vi.fn()} />);
		await userEvent.selectOptions(screen.getByRole("combobox"), "ELEMENTAR");
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
