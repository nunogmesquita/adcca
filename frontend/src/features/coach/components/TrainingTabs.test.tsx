import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { TrainingTabs } from "./TrainingTabs";

afterEach(cleanup);

function show(path: string) {
	const router = createMemoryRouter(
		[
			{
				path: "/equipas/:teamId",
				children: [
					{ path: "treinos/:eventId", element: <TrainingTabs eventId="ev1" /> },
					{ path: "presencas/:eventId", element: <TrainingTabs eventId="ev1" /> },
				],
			},
		],
		{ initialEntries: [path] },
	);
	render(<RouterProvider router={router} />);
}

describe("TrainingTabs", () => {
	it("links the plan and the attendance of the same training", () => {
		show("/equipas/t1/treinos/ev1");
		expect(screen.getByRole("link", { name: "Plano" })).toHaveAttribute(
			"href",
			"/equipas/t1/treinos/ev1",
		);
		expect(screen.getByRole("link", { name: "Presenças" })).toHaveAttribute(
			"href",
			"/equipas/t1/presencas/ev1",
		);
	});

	it("marks the tab that is open", () => {
		show("/equipas/t1/presencas/ev1");
		expect(screen.getByRole("link", { name: "Presenças" })).toHaveAttribute("aria-current", "page");
		expect(screen.getByRole("link", { name: "Plano" })).not.toHaveAttribute("aria-current");
	});
});
