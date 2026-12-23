import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { TeamHubHeader } from "./TeamHubHeader";

afterEach(cleanup);

const staff = (n: number) =>
	Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: `Pessoa ${i}` }));

function show(count: number) {
	render(
		<MemoryRouter>
			<TeamHubHeader name="Iniciados A" subtitle="Futsal · Iniciados" staff={staff(count)} />
		</MemoryRouter>,
	);
}

describe("TeamHubHeader", () => {
	it("shows the team, its sport and level, and a way back to the teams", () => {
		show(2);
		expect(screen.getByRole("heading", { name: "Iniciados A" })).toBeInTheDocument();
		expect(screen.getByText("Futsal · Iniciados")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Minhas Equipas/ })).toHaveAttribute(
			"href",
			"/treinador/equipas",
		);
	});

	it("shows one avatar per staff member, and counts the rest", () => {
		show(7);
		expect(screen.getByRole("list", { name: "7 pessoas na equipa técnica" })).toBeInTheDocument();
		expect(screen.getByText("+2")).toBeInTheDocument();
	});

	it("shows a member's photo, and initials for those without one", () => {
		render(
			<MemoryRouter>
				<TeamHubHeader
					name="Iniciados A"
					subtitle="Futsal"
					staff={[
						{ id: "a", name: "Bruno Vaz", photoUrl: "https://img.example/bruno.jpg" },
						{ id: "b", name: "Nuno Mesquita", photoUrl: null },
					]}
				/>
			</MemoryRouter>,
		);
		expect(screen.getByRole("img", { name: "Bruno Vaz" })).toHaveAttribute(
			"src",
			"https://img.example/bruno.jpg",
		);
		expect(screen.queryByRole("img", { name: "Nuno Mesquita" })).not.toBeInTheDocument();
		expect(screen.getByText("NM")).toBeInTheDocument();
	});

	it("in its compact form keeps the name, the sport and the way back, without the staff", () => {
		render(
			<MemoryRouter>
				<TeamHubHeader name="Iniciação" subtitle="Dança Criativa" staff={staff(2)} compact />
			</MemoryRouter>,
		);
		expect(screen.getByRole("heading", { name: "Iniciação" })).toBeInTheDocument();
		expect(screen.getByText("Dança Criativa")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Minhas Equipas" })).toBeInTheDocument();
		expect(screen.queryByRole("list")).not.toBeInTheDocument();
	});

	it("shows no staff row when nobody is listed", () => {
		show(0);
		expect(screen.queryByRole("list")).not.toBeInTheDocument();
	});
});
