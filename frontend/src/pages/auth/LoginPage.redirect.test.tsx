import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "./LoginPage";

const auth = vi.hoisted(() => ({ user: null as null | { isAdmin: boolean; isCoach: boolean } }));

vi.mock("../../auth/AuthContext", () => ({
	useAuth: () => ({ user: auth.user, login: vi.fn() }),
}));

afterEach(() => {
	cleanup();
	auth.user = null;
});

function openLogin() {
	render(
		<MemoryRouter initialEntries={["/login"]}>
			<Routes>
				<Route path="/login" element={<LoginPage />} />
				<Route path="/admin" element={<p>Painel admin</p>} />
				<Route path="/treinador" element={<p>Área do treinador</p>} />
				<Route path="/" element={<p>Início</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("LoginPage when already signed in", () => {
	it("takes an admin to the admin panel", () => {
		auth.user = { isAdmin: true, isCoach: false };
		openLogin();

		expect(screen.getByText("Painel admin")).toBeInTheDocument();
	});

	it("takes a coach to the coach panel", () => {
		auth.user = { isAdmin: false, isCoach: true };
		openLogin();

		expect(screen.getByText("Área do treinador")).toBeInTheDocument();
	});

	it("takes someone who is both to the admin panel, where the switch to the coach panel is", () => {
		auth.user = { isAdmin: true, isCoach: true };
		openLogin();

		expect(screen.getByText("Painel admin")).toBeInTheDocument();
	});

	it("takes someone with no role home", () => {
		auth.user = { isAdmin: false, isCoach: false };
		openLogin();

		expect(screen.getByText("Início")).toBeInTheDocument();
	});
});
