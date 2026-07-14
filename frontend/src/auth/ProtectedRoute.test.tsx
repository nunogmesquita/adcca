import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "./ProtectedRoute";

const mockUseAuth = vi.fn();

vi.mock("./AuthContext", () => ({
	useAuth: () => mockUseAuth(),
}));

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
			user: { email: "parent@example.com", groups: ["PARENT"], isAdmin: false },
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
});
