import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ChangePasswordPage } from "./ChangePasswordPage";

vi.mock("../../auth/AuthContext", () => ({
	useAuth: () => ({
		completeNewPassword: vi.fn().mockResolvedValue(undefined),
	}),
}));

vi.mock("react-router-dom", async () => {
	const actual = await vi.importActual("react-router-dom");
	return { ...actual, useNavigate: () => vi.fn() };
});

describe("ChangePasswordPage", () => {
	it("should render password and confirm password fields", () => {
		render(
			<MemoryRouter>
				<ChangePasswordPage />
			</MemoryRouter>,
		);

		expect(screen.getByLabelText("Nova palavra-passe")).toBeInTheDocument();
		expect(screen.getByLabelText("Confirmar palavra-passe")).toBeInTheDocument();
	});

	it("should render title and description", () => {
		render(
			<MemoryRouter>
				<ChangePasswordPage />
			</MemoryRouter>,
		);

		expect(screen.getAllByText("Alterar palavra-passe").length).toBeGreaterThan(0);
		expect(
			screen.getAllByText(/É necessário definir uma nova palavra-passe/).length,
		).toBeGreaterThan(0);
	});

	it("should render submit button", () => {
		render(
			<MemoryRouter>
				<ChangePasswordPage />
			</MemoryRouter>,
		);

		expect(screen.getAllByText("Definir palavra-passe").length).toBeGreaterThan(0);
	});
});
