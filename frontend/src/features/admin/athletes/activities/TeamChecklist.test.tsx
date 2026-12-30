import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamChoice } from "@/api/athleteActivities";
import { choices } from "./activityFixtures";
import { TeamChecklist } from "./TeamChecklist";

afterEach(cleanup);

const futsal = choices().teams.filter((team) => team.sport === "Futsal");

function show(teams: TeamChoice[], picked: string[] = [], playsUpIn?: string) {
	const onChange = vi.fn();
	render(
		<TeamChecklist
			teams={teams}
			level={playsUpIn ?? "Infantis"}
			playsUp={playsUpIn !== undefined}
			picked={picked}
			onChange={onChange}
			emptyMessage="Ainda não há equipas."
		/>,
	);
	return onChange;
}

describe("TeamChecklist", () => {
	it("puts the teams of the athlete's level first, then those played up in", () => {
		show(futsal);

		expect(screen.getByRole("group", { name: "Equipas" })).toHaveTextContent(
			"EquipasEscalão do atleta (Infantis)Infantis AInfantis BOutros escalões (jogar acima)Iniciados",
		);
	});

	it("does not call a level played up in the athlete's own, nor those below it higher ones", () => {
		show(futsal, [], "Iniciados");

		expect(screen.getByRole("group", { name: "Equipas" })).toHaveTextContent(
			"EquipasEscalão escolhido (Iniciados)IniciadosOutros escalõesInfantis A (Infantis)",
		);
	});

	it("adds and takes away one team at a time", async () => {
		const onChange = show(futsal, ["team-infantis-a"]);

		await userEvent.click(screen.getByRole("checkbox", { name: "Iniciados" }));
		expect(onChange).toHaveBeenLastCalledWith(["team-infantis-a", "team-iniciados"]);
		await userEvent.click(screen.getByRole("checkbox", { name: "Infantis A" }));
		expect(onChange).toHaveBeenLastCalledWith([]);
	});

	it("says why the level has none, still offering the others", () => {
		show(futsal.filter((team) => team.level === "Iniciados"));

		expect(screen.getByText("Ainda não há equipas.")).toBeInTheDocument();
		expect(screen.getAllByRole("checkbox")).toHaveLength(1);
	});

	it("names the level of a team not named after it", () => {
		show([{ ...futsal[2], name: "Equipa B" } as TeamChoice]);

		expect(screen.getByRole("checkbox", { name: "Equipa B (Iniciados)" })).toBeInTheDocument();
	});
});
