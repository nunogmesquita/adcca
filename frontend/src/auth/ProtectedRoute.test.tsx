import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "./ProtectedRoute";

const mockUseAuth = vi.fn();

afterEach(() => {
	cleanup();
});

vi.mock("./AuthContext", () => ({
	useAuth: () => mockUseAuth(),
}));

function renderPanels(initialEntry: string) {
	return render(
		<MemoryRouter initialEntries={[initialEntry]}>
			<Routes>
				<Route
					path="/admin"
					element={
						<ProtectedRoute requiredRole="ADMIN">
							<div>Admin Content</div>
						</ProtectedRoute>
					}
				/>
				<Route
					path="/treinador"
					element={
						<ProtectedRoute requiredRole="COACH">
							<div>Coach Content</div>
						</ProtectedRoute>
					}
				/>
				<Route path="/" element={<div>Home Page</div>} />
			</Routes>
		</MemoryRouter>,
	);
}

function renderProtectedRoute(initialEntry = "/admin") {
	return render(
		<MemoryRouter initialEntries={[initialEntry]}>
			<Routes>
				<Route
					path="/admin"
					element={
						<ProtectedRoute requiredRole="ADMIN">
							<div>Admin Content</div>
						</ProtectedRoute>
					}
				/>
				<Route path="/login" element={<div>Login Page</div>} />
				<Route path="/" element={<div>Home Page</div>} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("ProtectedRoute", () => {
	it("should show loading state", () => {
		mockUseAuth.mockReturnValue({ user: null, loading: true });
		renderProtectedRoute();

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
	});

	it("should redirect to login when not authenticated", () => {
		mockUseAuth.mockReturnValue({ user: null, loading: false });
		renderProtectedRoute();

		expect(screen.getByText("Login Page")).toBeInTheDocument();
	});

	it("should redirect to home when user lacks required role", () => {
		mockUseAuth.mockReturnValue({
			user: { email: "someone@example.com", groups: [], isAdmin: false },
			loading: false,
		});
		renderProtectedRoute();

		expect(screen.getByText("Home Page")).toBeInTheDocument();
	});

	it("should render children when user has required role", () => {
		mockUseAuth.mockReturnValue({
			user: { email: "admin@adcca.pt", groups: ["ADMIN"], isAdmin: true },
			loading: false,
		});
		renderProtectedRoute();

		expect(screen.getByText("Admin Content")).toBeInTheDocument();
	});

	describe("the coach panel", () => {
		const user = (overrides: object) => ({
			user: { email: "x@adcca.pt", groups: [], isAdmin: false, isCoach: false, ...overrides },
			loading: false,
		});

		it("lets a coach in", () => {
			mockUseAuth.mockReturnValue(user({ isCoach: true }));
			renderPanels("/treinador");

			expect(screen.getByText("Coach Content")).toBeInTheDocument();
		});

		it("lets an admin in too", () => {
			mockUseAuth.mockReturnValue(user({ isAdmin: true }));
			renderPanels("/treinador");

			expect(screen.getByText("Coach Content")).toBeInTheDocument();
		});

		it("sends someone who is neither home", () => {
			mockUseAuth.mockReturnValue(user({}));
			renderPanels("/treinador");

			expect(screen.getByText("Home Page")).toBeInTheDocument();
		});

		it("sends a coach who opens the admin panel to their own panel, not the home page", () => {
			mockUseAuth.mockReturnValue(user({ isCoach: true }));
			renderPanels("/admin");

			expect(screen.getByText("Coach Content")).toBeInTheDocument();
		});

		it("still sends someone with no role from the admin panel home", () => {
			mockUseAuth.mockReturnValue(user({}));
			renderPanels("/admin");

			expect(screen.getByText("Home Page")).toBeInTheDocument();
		});
	});
});
