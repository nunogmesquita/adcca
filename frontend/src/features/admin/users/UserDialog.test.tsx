import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppUser } from "@/api/users";
import { resendInvite } from "@/api/users";
import { UserDialog } from "./UserDialog";

vi.mock("react-router", () => ({ useNavigate: () => vi.fn() }));

vi.mock("@/api/users", () => ({
	resendInvite: vi.fn(async (email: string) => ({ ...base, email, id: email, status: "PENDING" })),
	grantAdmin: vi.fn(),
	revokeAdmin: vi.fn(),
	disableUser: vi.fn(),
	enableUser: vi.fn(),
}));

const base: AppUser = {
	id: "a@adcca.pt",
	email: "a@adcca.pt",
	name: "Ana",
	groups: ["ADMIN"],
	status: "ACTIVE",
	createdAt: null,
	coachId: null,
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function renderDialog(user: AppUser, isLastActiveAdmin = false) {
	const onUpdated = vi.fn();
	render(
		<UserDialog
			user={user}
			currentEmail="me@adcca.pt"
			isLastActiveAdmin={isLastActiveAdmin}
			onClose={vi.fn()}
			onUpdated={onUpdated}
		/>,
	);
	return onUpdated;
}

describe("UserDialog", () => {
	it("protects the last active admin", () => {
		renderDialog(base, true);

		expect(screen.getByText("É o único administrador ativo.")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Remover admin" })).not.toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Desativar" })).not.toBeInTheDocument();
	});

	it("resends a pending invitation without asking", async () => {
		const user = userEvent.setup();
		const onUpdated = renderDialog({ ...base, status: "PENDING" });

		await user.click(screen.getByRole("button", { name: "Reenviar convite" }));

		await waitFor(() => expect(resendInvite).toHaveBeenCalledWith("a@adcca.pt"));
		expect(onUpdated).toHaveBeenCalled();
		expect(screen.getByText("Convite reenviado para a@adcca.pt.")).toBeInTheDocument();
	});

	it("offers enabling a disabled non-coach account", () => {
		renderDialog({ ...base, groups: [], status: "DISABLED" });

		expect(screen.getByRole("button", { name: "Ativar" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Tornar admin" })).toBeInTheDocument();
	});
});
