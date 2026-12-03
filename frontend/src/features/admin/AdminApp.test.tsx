import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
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
});
