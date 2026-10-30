import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ConquistasBand } from "./ConquistasBand";

afterEach(() => {
	cleanup();
});

describe("ConquistasBand", () => {
	it("shows the titles and leads to the Conquistas page with one link", () => {
		render(
			<MemoryRouter>
				<ConquistasBand />
			</MemoryRouter>,
		);

		const banners = screen.getByRole("list", { name: "Títulos da ADCCA" });
		expect(within(banners).getAllByRole("listitem")).toHaveLength(3);
		expect(within(banners).queryByRole("link")).toBeNull();
		expect(screen.getByRole("link", { name: "Ver conquistas" })).toHaveAttribute(
			"href",
			"/modalidades/conquistas",
		);
	});
});
