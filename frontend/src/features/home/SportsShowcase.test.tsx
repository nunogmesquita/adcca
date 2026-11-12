import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { SportsShowcase } from "./SportsShowcase";

afterEach(cleanup);

describe("SportsShowcase", () => {
	it("leads each sport to its own place on the modalidades page", () => {
		render(
			<MemoryRouter>
				<SportsShowcase />
			</MemoryRouter>,
		);

		const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
		expect(hrefs).toEqual([
			"/modalidades#futsal",
			"/modalidades#volleyball",
			"/modalidades#dance",
			"/modalidades#chess",
			"/modalidades#gymnastics",
			"/modalidades#swimming",
		]);
	});
});
