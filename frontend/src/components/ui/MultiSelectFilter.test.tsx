import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MultiSelectFilter } from "./MultiSelectFilter";

afterEach(cleanup);

describe("MultiSelectFilter", () => {
	it("is as tall as the other filter controls", () => {
		render(
			<MultiSelectFilter
				id="filter-sport"
				label="Modalidade"
				options={[{ key: "Futsal", label: "Futsal" }]}
				selected={new Set()}
				onChange={vi.fn()}
			/>,
		);

		expect(screen.getByRole("button")).toHaveClass("min-h-11", "md:h-9", "md:min-h-0");
	});
});
