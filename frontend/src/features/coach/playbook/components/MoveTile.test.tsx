import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { MoveSummary } from "@/api/coachMoves";
import { MoveTile } from "./MoveTile";

afterEach(cleanup);

const move: MoveSummary = {
	id: "m1",
	title: "Canto: bloqueio e remate",
	moment: "ESQUEMAS_TATICOS",
	tactic: "GR+3x1",
	keyPoints: [],
	frames: [
		{ view: "HALF_ATTACK", note: null, items: [] },
		{ view: "HALF_ATTACK", note: null, items: [] },
	],
	principles: [],
	imageUrl: null,
	authorName: "Nuno",
	authorId: "c1",
	forkedFromId: null,
	updatedAt: "2026-11-03T10:00:00Z",
};

describe("MoveTile", () => {
	it("shows the first step and says where the move belongs, the picture opening it too", () => {
		const { container } = render(
			<MemoryRouter>
				<MoveTile move={move} momentName="Esquemas táticos" to="/x" />
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("link", { name: "Canto: bloqueio e remate" }).getAttribute("href"),
		).toBe("/x");
		expect(screen.getByText("Esquemas táticos. GR+3x1. 2 passos")).toBeTruthy();
		expect(container.querySelector("a svg")?.getAttribute("viewBox")).toBe("20 -1 21 22");
	});

	it("shows an imported picture when nothing is drawn", () => {
		const { container } = render(
			<MemoryRouter>
				<MoveTile
					move={{ ...move, frames: [], imageUrl: "https://x/i.png" }}
					momentName="X"
					to="/x"
				/>
			</MemoryRouter>,
		);
		expect(container.querySelector("img")?.getAttribute("src")).toBe("https://x/i.png");
		expect(screen.getByText("X. GR+3x1. Imagem importada")).toBeTruthy();
	});
});
