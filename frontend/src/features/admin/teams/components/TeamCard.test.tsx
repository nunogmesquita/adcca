import { DndContext } from "@dnd-kit/core";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Team } from "@/api/teams.ts";
import { TeamCard } from "./TeamCard";

afterEach(cleanup);

const team: Team = {
	id: "t1",
	name: "Futsal Petizes",
	activityId: "a1",
	sport: "Futsal",
	level: "Petizes",
	coaches: [
		{ id: "c1", name: "Rui Costa" },
		{ id: "c2", name: "Ana Dias" },
	],
	athletes: [],
	schedule: [],
};

function show(value: Team) {
	render(
		<MemoryRouter>
			<DndContext>
				<TeamCard
					team={value}
					onRemoveAthlete={vi.fn()}
					onUpdateRosterEntry={vi.fn()}
					onAddAthleteClick={vi.fn()}
					onEditTeam={vi.fn()}
					onDeleteTeam={vi.fn()}
				/>
			</DndContext>
		</MemoryRouter>,
	);
}

describe("TeamCard", () => {
	it("links each coach to the coach page", () => {
		show(team);

		expect(screen.getByRole("link", { name: "Rui Costa" })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica/c1",
		);
		expect(screen.getByRole("link", { name: "Ana Dias" })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica/c2",
		);
	});

	it("shows no coach links for a team without coaches", () => {
		show({ ...team, coaches: [] });

		expect(screen.getAllByRole("link").map((l) => l.getAttribute("aria-label"))).toEqual([
			`Jogos de ${team.name}`,
			`Galeria de ${team.name}`,
		]);
	});

	it("opens the team's gallery", () => {
		show(team);
		expect(screen.getByRole("link", { name: `Galeria de ${team.name}` })).toHaveAttribute(
			"href",
			`/admin/equipas/${team.id}/galeria`,
		);
	});

	it("links a futsal or volleyball team to its games, and no other sport", () => {
		show(team);
		expect(screen.getByRole("link", { name: `Jogos de ${team.name}` })).toHaveAttribute(
			"href",
			`/admin/jogos?vista=epoca&team=${team.id}`,
		);
		cleanup();
		show({ ...team, sport: "Xadrez" });
		expect(screen.queryByRole("link", { name: /^Jogos de/ })).not.toBeInTheDocument();
	});

	it("keeps the edit and delete buttons in a non-wrapping header", () => {
		show(team);

		const actions = screen.getByRole("button", { name: "Editar equipa" })
			.parentElement as HTMLElement;
		expect(actions).toHaveClass("shrink-0");
		expect(actions.parentElement).not.toHaveClass("flex-wrap");
	});
	it("offers the shirt number only in sports that use one", () => {
		const athlete = {
			id: "a1",
			name: "Maria Mesquita",
			birthDate: "2015-03-01",
			gender: "F",
			jerseyNumber: 7,
			position: null,
			suspended: false,
			archived: false,
		};
		show({ ...team, athletes: [athlete] });
		expect(screen.getByTitle("Editar número e posição")).toHaveTextContent("7");
		cleanup();
		show({ ...team, sport: "Xadrez", athletes: [athlete] });
		expect(screen.getByText("Maria Mesquita")).toBeInTheDocument();
		expect(screen.queryByTitle("Editar número e posição")).not.toBeInTheDocument();
	});
});
