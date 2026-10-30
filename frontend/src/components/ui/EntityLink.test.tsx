import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { EntityLink } from "./EntityLink";

afterEach(cleanup);

describe("EntityLink", () => {
	it("links to the record and keeps the caller's classes", () => {
		render(
			<MemoryRouter>
				<EntityLink to="/admin/atletas/a1" className="truncate">
					Ana
				</EntityLink>
			</MemoryRouter>,
		);

		const link = screen.getByRole("link", { name: "Ana" });
		expect(link).toHaveAttribute("href", "/admin/atletas/a1");
		expect(link).toHaveClass("truncate", "hover:underline");
	});
});
