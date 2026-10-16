import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachLayout } from "./CoachLayout";

const auth = vi.hoisted(() => ({
	user: { email: "rui@adcca.pt", name: "Rui", isAdmin: false, isCoach: true } as {
		email: string;
		name: string;
		isAdmin: boolean;
		isCoach: boolean;
	},
}));

vi.mock("@/api/coachProfile", () => ({
	fetchMyProfile: vi.fn().mockResolvedValue({ id: "c1", profileComplete: true }),
}));

vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({ user: auth.user, logout: vi.fn() }),
}));

afterEach(() => {
	cleanup();
});

function renderLayout() {
	return render(
		<MemoryRouter initialEntries={["/treinador"]}>
			<Routes>
				<Route path="/treinador" element={<CoachLayout />}>
					<Route index element={<p>Página</p>} />
				</Route>
			</Routes>
		</MemoryRouter>,
	);
}

describe("CoachLayout", () => {
	it("shows the coach navigation and the page", () => {
		renderLayout();

		expect(screen.getByText("Página")).toBeInTheDocument();
		const sidebar = screen.getAllByRole("navigation", { name: "Navegação principal" })[0];
		for (const name of ["Início", "Equipas", "Atletas", "Atividades", "Horários", "EE"]) {
			expect(within(sidebar).getByRole("link", { name })).toBeInTheDocument();
		}
	});

	it("keeps four destinations in the phone's bottom bar", () => {
		renderLayout();

		const tabs = screen.getByRole("navigation", { name: "Secções principais" });
		expect(
			within(tabs)
				.getAllByRole("link")
				.map((l) => l.textContent),
		).toEqual([
			"home" + "Início",
			"groups" + "Equipas",
			"person" + "Atletas",
			"account_circle" + "Perfil",
		]);
	});

	it("offers no panel switch to a coach who is not an admin", () => {
		renderLayout();

		expect(screen.queryByRole("link", { name: "Painel de administração" })).toBeNull();
	});

	it("offers the admin panel to someone who is both", () => {
		auth.user = { ...auth.user, isAdmin: true };
		renderLayout();

		expect(screen.getByRole("link", { name: "Painel de administração" })).toHaveAttribute(
			"href",
			"/admin",
		);
		auth.user = { ...auth.user, isAdmin: false };
	});
});
