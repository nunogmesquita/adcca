import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamDetailLayout } from "./TeamDetailLayout";

const fetchTeamById = vi.hoisted(() => vi.fn());

vi.mock("@/api/teams", () => ({ fetchTeamById }));

function team(id: string, name: string) {
	return { id, name, sport: "Futsal", level: "Iniciados" };
}

function GoTo({ to }: Readonly<{ to: string }>) {
	const navigate = useNavigate();
	return (
		<button type="button" onClick={() => navigate(to)}>
			ir
		</button>
	);
}

function renderAt(path: string) {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<GoTo to="/treinador/equipas/b/plantel" />
			<Routes>
				<Route path="/treinador/equipas/:teamId" element={<TeamDetailLayout />}>
					<Route path="plantel" element={<p>Plantel</p>} />
				</Route>
				<Route path="/sem-equipa" element={<TeamDetailLayout />} />
			</Routes>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	fetchTeamById.mockReset();
});

afterEach(() => {
	cleanup();
});

describe("TeamDetailLayout", () => {
	it("shows the team name, its tabs and the page", async () => {
		fetchTeamById.mockResolvedValue(team("a", "Iniciados A"));

		renderAt("/treinador/equipas/a/plantel");

		expect(await screen.findByText("Iniciados A")).toBeInTheDocument();
		expect(screen.getByText("Plantel", { selector: "p" })).toBeInTheDocument();
		expect(screen.getAllByRole("link").map((l) => l.getAttribute("href"))).toContain(
			"/treinador/equipas/a/plantel",
		);
	});

	it("shows the error from the server", async () => {
		fetchTeamById.mockRejectedValue(new Error("Não tem permissão para aceder a esta equipa"));

		renderAt("/treinador/equipas/a/plantel");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não tem permissão para aceder a esta equipa",
		);
	});

	it("forgets a failed load when another team is opened", async () => {
		fetchTeamById
			.mockRejectedValueOnce(new Error("falhou"))
			.mockResolvedValueOnce(team("b", "Juvenis B"));

		renderAt("/treinador/equipas/a/plantel");
		expect(await screen.findByRole("alert")).toHaveTextContent("falhou");

		screen.getByRole("button", { name: "ir" }).click();

		expect(await screen.findByText("Juvenis B")).toBeInTheDocument();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("ignores a slow answer for a team the user already left", async () => {
		let resolveFirst: (value: unknown) => void = () => {};
		fetchTeamById
			.mockReturnValueOnce(
				new Promise((resolve) => {
					resolveFirst = resolve;
				}),
			)
			.mockResolvedValueOnce(team("b", "Juvenis B"));

		renderAt("/treinador/equipas/a/plantel");
		screen.getByRole("button", { name: "ir" }).click();
		expect(await screen.findByText("Juvenis B")).toBeInTheDocument();

		resolveFirst(team("a", "Iniciados A"));

		await waitFor(() => expect(screen.queryByText("Iniciados A")).toBeNull());
		expect(screen.getByText("Juvenis B")).toBeInTheDocument();
	});

	it("does not spin forever without a team id", () => {
		renderAt("/sem-equipa");

		expect(screen.getByRole("alert")).toBeInTheDocument();
		expect(fetchTeamById).not.toHaveBeenCalled();
	});
});
