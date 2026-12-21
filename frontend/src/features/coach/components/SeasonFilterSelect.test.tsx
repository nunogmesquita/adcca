import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeasonFilterSelect } from "./SeasonFilterSelect";

const api = vi.hoisted(() => ({ fetchCompetitions: vi.fn() }));
vi.mock("@/api/coachTeams", () => api);

afterEach(cleanup);

describe("SeasonFilterSelect", () => {
	it("offers all, official, friendlies and the competitions games were in", async () => {
		api.fetchCompetitions.mockResolvedValue([
			{ id: "liga", name: "Distrital", phase: "1.ª Série" },
			{ id: "taca", name: "Taça", phase: null },
		]);
		const onChange = vi.fn();
		render(
			<SeasonFilterSelect teamId="t" value="ALL" used={new Set(["liga"])} onChange={onChange} />,
		);
		const select = screen.getByRole("combobox");
		await screen.findByRole("option", { name: "Distrital · 1.ª Série" });
		expect(screen.queryByRole("option", { name: "Taça" })).toBeNull();
		await userEvent.selectOptions(select, "C:liga");
		expect(onChange).toHaveBeenCalledWith("C:liga");
	});
});
