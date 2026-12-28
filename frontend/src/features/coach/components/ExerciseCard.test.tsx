import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseSummary } from "@/api/coachLibrary";
import { ExerciseCard } from "./ExerciseCard";

afterEach(cleanup);

const exercise: ExerciseSummary = {
	id: "e1",
	name: "Rondo 4x2",
	part: "INITIAL",
	players: 6,
	durationSeconds: 600,
	objectives: "Circulação de bola",
	diagramUrl: null,
	authorName: "Rita",
	authorId: "c1",
	updatedAt: "2026-10-16T10:00:00Z",
};

describe("ExerciseCard", () => {
	it("shows the players and objectives, leaving part and duration to the training", () => {
		render(
			<ul>
				<ExerciseCard exercise={exercise} actionLabel="Abrir" onAction={() => {}} />
			</ul>,
		);
		expect(screen.getByText("Rondo 4x2")).toBeInTheDocument();
		expect(screen.queryByText("Parte inicial")).toBeNull();
		expect(screen.getByText("6 jogadores")).toBeInTheDocument();
		expect(screen.queryByText("10 min")).toBeNull();
		expect(screen.getByText("Circulação de bola")).toBeInTheDocument();
	});

	it("does the action when chosen", async () => {
		const onAction = vi.fn();
		render(
			<ul>
				<ExerciseCard exercise={exercise} actionLabel="Abrir" onAction={onAction} />
			</ul>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Abrir: Rondo 4x2" }));
		expect(onAction).toHaveBeenCalledWith(exercise);
	});

	it("stars it without doing the action", async () => {
		const onAction = vi.fn();
		const onFavourite = vi.fn();
		render(
			<ul>
				<ExerciseCard
					exercise={exercise}
					actionLabel="Abrir"
					onAction={onAction}
					onFavourite={onFavourite}
				/>
			</ul>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Favorito: Rondo 4x2" }));
		expect(onFavourite).toHaveBeenCalledWith(exercise, true);
		expect(onAction).not.toHaveBeenCalled();
	});

	it("opens the diagram large on a click, without doing the action", async () => {
		const onAction = vi.fn();
		const { container } = render(
			<ul>
				<ExerciseCard
					exercise={{ ...exercise, diagramUrl: "https://s3/d" }}
					actionLabel="Abrir"
					onAction={onAction}
				/>
			</ul>,
		);
		expect(container.querySelector("img")).toHaveAttribute("src", "https://s3/d");
		await userEvent.click(screen.getByRole("button", { name: "Ver Rondo 4x2" }));
		expect(await screen.findByRole("dialog")).toBeInTheDocument();
		expect(onAction).not.toHaveBeenCalled();
	});
});
