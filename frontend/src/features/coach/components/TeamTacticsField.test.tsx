import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TeamTacticsField } from "./TeamTacticsField";

const api = vi.hoisted(() => ({ updateTeamTactics: vi.fn() }));
vi.mock("@/api/coachTeams", () => api);

afterEach(cleanup);

describe("TeamTacticsField", () => {
	it("saves the list once it changes", async () => {
		api.updateTeamTactics.mockResolvedValue({ tactics: ["GR+4x0"] });
		const onChange = vi.fn();
		render(<TeamTacticsField teamId="t" tactics={["GR+3x1"]} onChange={onChange} />);
		const save = screen.getByRole("button", { name: "Guardar táticas" });
		expect(save.hasAttribute("disabled")).toBe(true);
		const row = screen.getByRole("textbox");
		await userEvent.clear(row);
		await userEvent.type(row, "GR+4x0");
		await userEvent.click(save);
		await waitFor(() => expect(onChange).toHaveBeenCalledWith(["GR+4x0"]));
	});

	it("adds a tactic, not a task", () => {
		render(<TeamTacticsField teamId="t" tactics={["GR+3x1"]} onChange={vi.fn()} />);
		expect(screen.getByRole("button", { name: /Adicionar tática/ })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Adicionar tarefa/ })).not.toBeInTheDocument();
	});
});
