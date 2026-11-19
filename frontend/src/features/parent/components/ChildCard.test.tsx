import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ChildCard } from "./ChildCard";

afterEach(cleanup);

describe("ChildCard", () => {
	it("shows the activities, marking a waitlisted one, and opens the child", () => {
		render(
			<MemoryRouter>
				<ChildCard
					child={{
						id: "c1",
						name: "Inês Ferreira",
						birthDate: "2013-05-01",
						archived: false,
						renewable: false,
						activities: [
							{ name: "Voleibol Iniciadas", waitlisted: false },
							{ name: "Xadrez", waitlisted: true },
						],
					}}
				/>
			</MemoryRouter>,
		);

		expect(screen.getByRole("link")).toHaveAttribute("href", "/encarregado/filhos/c1");
		expect(screen.getByText(/Voleibol Iniciadas, Xadrez \(lista de espera\)/)).toBeInTheDocument();
	});

	it("greys out a child who left the club and says nothing more than their age", () => {
		render(
			<MemoryRouter>
				<ChildCard
					child={{
						id: "c2",
						name: "Rui",
						birthDate: "2012-01-01",
						archived: true,
						renewable: true,
						activities: [],
					}}
				/>
			</MemoryRouter>,
		);

		expect(screen.queryByText(/Saiu do clube/)).toBeNull();
		expect(screen.getByRole("link")).toHaveClass("opacity-60", "grayscale");
		expect(screen.getByText(/anos$/)).toBeInTheDocument();
	});

	it("shows the athlete's photo, or the initials without one", () => {
		const base = {
			id: "c3",
			name: "Inês Ferreira",
			birthDate: "2013-05-01",
			archived: false,
			renewable: false,
			activities: [],
		};
		const { container, rerender } = render(
			<MemoryRouter>
				<ChildCard child={{ ...base, photoUrl: "https://files.test/ines.jpg" }} />
			</MemoryRouter>,
		);
		expect(container.querySelector("img")).toHaveAttribute("src", "https://files.test/ines.jpg");

		rerender(
			<MemoryRouter>
				<ChildCard child={{ ...base, photoUrl: null }} />
			</MemoryRouter>,
		);
		expect(container.querySelector("img")).toBeNull();
		expect(screen.getByText("IF")).toBeInTheDocument();
	});
});
