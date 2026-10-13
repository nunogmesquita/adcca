import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppUser } from "@/api/users";
import { revokeAdmin } from "@/api/users";
import { UsersPage } from "./UsersPage";

vi.mock("react-router", () => ({ useNavigate: () => vi.fn() }));

vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({ user: { email: "me@adcca.pt" } }),
}));

function appUser(email: string, overrides: Partial<AppUser> = {}): AppUser {
	return {
		id: email,
		email,
		name: null,
		groups: ["ADMIN"],
		status: "ACTIVE",
		createdAt: "2026-01-15T10:00:00Z",
		coachId: null,
		...overrides,
	};
}

vi.mock("@/api/users", () => ({
	fetchUsers: vi.fn(async () => [
		appUser("me@adcca.pt"),
		appUser("other@adcca.pt"),
		appUser("pending@adcca.pt", { status: "PENDING" }),
		appUser("coach@adcca.pt", { groups: ["COACH"], coachId: "coach-1" }),
	]),
	revokeAdmin: vi.fn(async (email: string) => ({
		id: email,
		email,
		name: null,
		groups: [],
		status: "DISABLED",
		createdAt: null,
		coachId: null,
	})),
	grantAdmin: vi.fn(),
	disableUser: vi.fn(),
	enableUser: vi.fn(),
	resendInvite: vi.fn(),
	inviteAdmin: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

async function renderAndWait() {
	render(<UsersPage />);
	await waitFor(() => expect(screen.getAllByText("other@adcca.pt").length).toBeGreaterThan(0));
}

describe("UsersPage", () => {
	it("shows only active accounts until the status filter changes", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		expect(screen.queryByText("pending@adcca.pt")).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();

		await user.selectOptions(document.getElementById("filter-user-status") as HTMLElement, "");
		expect(screen.getAllByText("pending@adcca.pt").length).toBeGreaterThan(0);

		await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
		expect(screen.queryByText("pending@adcca.pt")).not.toBeInTheDocument();
	});

	it("removes another admin's role after confirmation", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getAllByText("other@adcca.pt")[0] as HTMLElement);
		await user.click(screen.getByRole("button", { name: "Remover admin" }));
		expect(screen.getByText(/A conta será desativada/)).toBeInTheDocument();
		await user.click(
			screen.getAllByRole("button", { name: "Remover admin" }).at(-1) as HTMLElement,
		);

		await waitFor(() => expect(revokeAdmin).toHaveBeenCalledWith("other@adcca.pt"));
		// The row is now disabled, so the default "Ativo" filter hides it.
		await user.click(screen.getByRole("button", { name: "Fechar" }));
		await waitFor(() => expect(screen.queryByText("other@adcca.pt")).not.toBeInTheDocument());
	});

	it("doesn't offer removing or disabling the signed-in admin", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getAllByText("me@adcca.pt")[0] as HTMLElement);

		expect(screen.getByText("Não pode alterar o seu próprio acesso.")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Remover admin" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Desativar" })).not.toBeInTheDocument();
	});

	it("sends coach accounts to the coach page instead of disabling them", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getAllByText("coach@adcca.pt")[0] as HTMLElement);

		expect(screen.getByRole("button", { name: "Ver treinador" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Tornar admin" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Desativar" })).not.toBeInTheDocument();
	});
});
