import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlanMaterials } from "./PlanMaterials";

afterEach(cleanup);

describe("PlanMaterials", () => {
	it("lists how many of each item the training needs", () => {
		render(
			<PlanMaterials
				materials={[
					{ item: "BOLAS", quantity: 6 },
					{ item: "CONES", quantity: 5 },
				]}
			/>,
		);
		expect(screen.getByText("6 × Bolas")).toBeInTheDocument();
		expect(screen.getByText("5 × Cones")).toBeInTheDocument();
	});

	it("says when no exercise lists material yet", () => {
		render(<PlanMaterials materials={[]} />);
		expect(screen.getByText("Os exercícios ainda não indicam material.")).toBeInTheDocument();
	});

	it("still shows what was typed by hand before, without asking to edit it", () => {
		render(<PlanMaterials materials={[]} legacy="12 cones" />);
		expect(screen.getByText("Escrito antes: 12 cones")).toBeInTheDocument();
		expect(screen.queryByRole("textbox")).toBeNull();
	});
});
