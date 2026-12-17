import { DndContext } from "@dnd-kit/core";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlanPartDropZone } from "./PlanPartDropZone";

afterEach(cleanup);

describe("PlanPartDropZone", () => {
	it("shows the part it wraps", () => {
		render(
			<DndContext>
				<PlanPartDropZone part="MAIN">
					<p>Parte fundamental</p>
				</PlanPartDropZone>
			</DndContext>,
		);
		expect(screen.getByText("Parte fundamental")).toBeInTheDocument();
	});
});
