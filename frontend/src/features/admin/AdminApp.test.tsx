import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminApp } from "./AdminApp";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/adminNotifications", async (original) => ({
	...(await original<typeof import("@/api/adminNotifications")>()),
	fetchAdminNotifications: vi.fn().mockRejectedValue(new Error("not under test")),
}));
vi.mock("@/api/seasons", async (original) => ({
	...(await original<typeof import("@/api/seasons")>()),
	fetchActiveSeasonName: vi.fn().mockRejectedValue(new Error("not under test")),
}));

vi.mock("@/features/admin/layout/AdminDashboard", () => ({
	AdminDashboard: () => <h1>Painel</h1>,
}));

vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({
		user: { name: "Ana", email: "ana@adcca.pt", isAdmin: true, isCoach: false },
		logout: vi.fn(),
		updateProfile: vi.fn(),
		changePassword: vi.fn(),
	}),
}));

// jsdom has no matchMedia; the layout's theme toggle asks for the system preference.
vi.stubGlobal("matchMedia", () => ({
	matches: false,
	addEventListener: vi.fn(),
	removeEventListener: vi.fn(),
}));

function Address() {
	return <output data-testid="address">{useLocation().pathname}</output>;
}

describe("AdminApp", () => {
	afterEach(() => cleanup());

	it("resolves panel routes under the /admin/* mount", async () => {
		// App mounts the lazily loaded panel at admin/*, so its routes are relative to /admin.
		render(
			<MemoryRouter initialEntries={["/admin/perfil"]}>
				<Routes>
					<Route path="admin/*" element={<AdminApp />} />
				</Routes>
			</MemoryRouter>,
		);

		expect(await screen.findByRole("heading", { name: "O meu perfil" })).toBeInTheDocument();
	});

	// Formação was a page once; the others never were.
	it.each(["/admin/formacao", "/admin/nao-existe", "/admin/jogos/nao-existe"])(
		"sends %s, which no page answers to, to the dashboard",
		async (address) => {
			render(
				<MemoryRouter initialEntries={[address]}>
					<Routes>
						<Route path="admin/*" element={<AdminApp />} />
					</Routes>
					<Address />
				</MemoryRouter>,
			);

			expect(await screen.findByRole("heading", { name: "Painel" })).toBeInTheDocument();
			expect(screen.getByTestId("address")).toHaveTextContent(/^\/admin$/);
			expect(screen.getAllByRole("link", { name: "Certificação" })).not.toHaveLength(0);
			expect(screen.queryByRole("link", { name: "Formação" })).not.toBeInTheDocument();
		},
	);
});
