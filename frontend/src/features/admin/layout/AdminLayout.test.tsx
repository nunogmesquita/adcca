import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminLayout } from "./AdminLayout";

vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({
		user: { email: "a@adcca.pt", name: "Ana", isAdmin: true, isCoach: false },
		logout: vi.fn(),
	}),
}));
vi.mock("@/contexts/ActiveSeasonContext", () => ({
	ActiveSeasonProvider: ({ children }: { children: React.ReactNode }) => children,
	useActiveSeasonStatus: () => ({ status: "ok" }),
}));
vi.mock("@/features/admin/notifications/NotificationBell", () => ({
	NotificationBell: () => null,
}));

afterEach(cleanup);

describe("AdminLayout", () => {
	it("keeps the four busiest sections and a Mais button in the phone's bottom bar", () => {
		render(
			<MemoryRouter initialEntries={["/admin"]}>
				<Routes>
					<Route path="/admin" element={<AdminLayout />}>
						<Route index element={<p>Página</p>} />
					</Route>
				</Routes>
			</MemoryRouter>,
		);
		const tabs = screen.getByRole("navigation", { name: "Secções principais" });
		for (const name of ["Dashboard", "Atletas", "Atividades", "Financeiro"]) {
			expect(within(tabs).getByRole("link", { name: new RegExp(name) })).toBeInTheDocument();
		}
		expect(within(tabs).getAllByRole("link")).toHaveLength(4);
		expect(within(tabs).getByRole("button", { name: "Mais" })).toBeInTheDocument();
	});
});
