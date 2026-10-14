import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "./LoginPage";

vi.mock("../../auth/AuthContext", () => ({
	useAuth: () => ({
		user: null,
		login: vi.fn().mockResolvedValue({ status: "SUCCESS" }),
	}),
}));

vi.mock("react-router", async () => {
	const actual = await vi.importActual("react-router");
	return { ...actual, useNavigate: () => vi.fn(), Navigate: () => null };
});

describe("LoginPage", () => {
	afterEach(cleanup);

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

	it.each([
		["inatividade", "A sessão foi terminada por inatividade. Inicie sessão novamente."],
		["expirada", "A sessão expirou. Inicie sessão novamente."],
	])("explains why the session ended (motivo=%s)", (motivo, message) => {
		render(
			<MemoryRouter initialEntries={[`/login?motivo=${motivo}`]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.getByRole("status")).toHaveTextContent(message);
	});

	it("shows no session message for an unknown or missing reason", () => {
		render(
			<MemoryRouter initialEntries={["/login?motivo=outro"]}>
				<LoginPage />
			</MemoryRouter>,
		);

		expect(screen.queryByRole("status")).not.toBeInTheDocument();
	});
});
