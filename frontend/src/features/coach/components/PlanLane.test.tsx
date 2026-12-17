import { DndContext } from "@dnd-kit/core";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlanLane } from "./PlanLane";

afterEach(cleanup);

function show(props: Partial<Parameters<typeof PlanLane>[0]> = {}) {
	const handlers = { onAddFromLibrary: vi.fn(), onAddNew: vi.fn() };
	render(
		<DndContext>
			<PlanLane
				part="MAIN"
				lane="goalkeeper"
				title="Guarda-redes"
				minutes={12.5}
				empty
				{...handlers}
				{...props}
			>
				{null}
			</PlanLane>
		</DndContext>,
	);
	return handlers;
}

describe("PlanLane", () => {
	it("names the lane with its time, and says when it has no exercises", () => {
		show();
		expect(screen.getByRole("region", { name: "Guarda-redes" })).toBeInTheDocument();
		expect(screen.getByText("12:30 min")).toBeInTheDocument();
		expect(screen.getByText("Sem exercícios nesta parte.")).toBeInTheDocument();
	});

	it("adds an exercise from the library or a new one", async () => {
		const h = show();
		await userEvent.click(screen.getByRole("button", { name: "Da biblioteca" }));
		await userEvent.click(screen.getByRole("button", { name: "Novo exercício" }));
		expect(h.onAddFromLibrary).toHaveBeenCalled();
		expect(h.onAddNew).toHaveBeenCalled();
	});
});
