import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { LoginPage } from "./LoginPage";

vi.mock("../../auth/AuthContext", () => ({
	useAuth: () => ({
		user: null,
		login: vi.fn().mockResolvedValue({ status: "SUCCESS" }),
	}),
}));

vi.mock("react-router-dom", async () => {
	const actual = await vi.importActual("react-router-dom");
	return { ...actual, useNavigate: () => vi.fn(), Navigate: () => null };
});

describe("LoginPage", () => {
	it("should render login form with email and password fields", () => {
		render(
			<MemoryRouter>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByLabelText("Email")).toBeInTheDocument();
		expect(screen.getByLabelText("Palavra-passe")).toBeInTheDocument();
		expect(screen.getAllByText("Entrar").length).toBeGreaterThan(0);
	});

	it("should render ADCCA logo and title", () => {
		render(
			<MemoryRouter>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getAllByText("Iniciar sessão").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Área reservada ADCCA").length).toBeGreaterThan(0);
	});
});
