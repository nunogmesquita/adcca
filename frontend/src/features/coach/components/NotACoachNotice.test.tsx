import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotACoachNotice } from "./NotACoachNotice";

const auth = vi.hoisted(() => ({ user: { isAdmin: false } }));

vi.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: auth.user }) }));

afterEach(() => {
	cleanup();
});

function show() {
	render(
		<MemoryRouter>
			<NotACoachNotice />
		</MemoryRouter>,
	);
}

describe("NotACoachNotice", () => {
	it("explains why there are no teams", () => {
		show();

		expect(screen.getByRole("status")).toHaveTextContent("não está associada a um treinador");
		expect(screen.queryByRole("link")).toBeNull();
	});

	it("sends an admin back to their own panel", () => {
		auth.user = { isAdmin: true };
		show();

		expect(screen.getByRole("link", { name: "Voltar ao painel de administração" })).toHaveAttribute(
			"href",
			"/admin",
		);
		auth.user = { isAdmin: false };
	});
});
