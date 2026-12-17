import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Link, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { HistoryBackLink } from "./HistoryBackLink";

afterEach(cleanup);

function show(initial: string) {
	const router = createMemoryRouter(
		[
			{ path: "/equipas/t1/planos", element: <p>Microciclo</p> },
			{ path: "/equipas/t1/ut", element: <Link to="/equipas/t1/treinos/u1">UT 44</Link> },
			{
				path: "/equipas/t1/treinos/u1",
				element: <HistoryBackLink fallback="/equipas/t1/planos" />,
			},
		],
		{ initialEntries: [initial] },
	);
	render(<RouterProvider router={router} />);
}

describe("HistoryBackLink", () => {
	it("goes back to the page the coach came from", async () => {
		show("/equipas/t1/ut");
		await userEvent.click(screen.getByRole("link", { name: "UT 44" }));
		await userEvent.click(screen.getByRole("button", { name: /Voltar/ }));
		expect(screen.getByRole("link", { name: "UT 44" })).toBeTruthy();
	});

	it("goes to the fallback when the page was opened on its own", async () => {
		show("/equipas/t1/treinos/u1");
		await userEvent.click(screen.getByRole("button", { name: /Voltar/ }));
		expect(screen.getByText("Microciclo")).toBeTruthy();
	});
});
