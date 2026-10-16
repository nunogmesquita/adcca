import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Coach, CoachAccountStatus } from "@/api/coaches";
import { CoachAccountSection } from "./CoachAccountSection";

const api = vi.hoisted(() => ({
	inviteCoach: vi.fn(),
	resendCoachInvite: vi.fn(),
	deactivateCoach: vi.fn(),
	reactivateCoach: vi.fn(),
}));

vi.mock("@/api/coaches", () => api);

function coach(overrides: Partial<Coach> = {}): Coach {
	return {
		id: "c1",
		name: "Rita Costa",
		givenName: "Rita",
		familyName: "Costa",
		kind: "COACH",
		active: true,
		accountStatus: "NO_ACCOUNT",
		email: "rita@adcca.pt",
		...overrides,
	} as Coach;
}

function show(c: Coach) {
	const onChange = vi.fn();
	render(<CoachAccountSection coach={c} onChange={onChange} />);
	return onChange;
}

const withStatus = (accountStatus: CoachAccountStatus, extra: Partial<Coach> = {}) =>
	coach({ accountStatus, ...extra });

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
});

afterEach(() => {
	cleanup();
});

describe("CoachAccountSection", () => {
	it("offers an invitation to a coach without a login and hands back the updated coach", async () => {
		const invited = withStatus("INVITED");
		api.inviteCoach.mockResolvedValue(invited);
		const onChange = show(coach());

		expect(screen.getByText("Sem conta")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Enviar convite" }));

		expect(api.inviteCoach).toHaveBeenCalledWith("c1");
		expect(onChange).toHaveBeenCalledWith(invited);
	});

	it("cannot invite without an email, and says what is missing", () => {
		show(coach({ email: null }));

		expect(screen.getByRole("button", { name: "Enviar convite" })).toBeDisabled();
		expect(
			screen.getByText("Indique o email do treinador para enviar o convite."),
		).toBeInTheDocument();
	});

	it("cannot invite without a family name, and says what is missing", () => {
		show(coach({ familyName: null }));

		expect(screen.getByRole("button", { name: "Enviar convite" })).toBeDisabled();
		expect(screen.getByText(/nome próprio e o apelido/)).toBeInTheDocument();
	});

	it("tells staff they have no access and offers no action", () => {
		show(coach({ kind: "STAFF" }));

		expect(screen.getByText("O staff não tem acesso à plataforma.")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("lets an invited coach's invitation be resent", async () => {
		api.resendCoachInvite.mockResolvedValue(withStatus("INVITED"));
		show(withStatus("INVITED"));

		expect(screen.getByText("Convite enviado")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Reenviar convite" }));

		expect(api.resendCoachInvite).toHaveBeenCalledWith("c1");
	});

	it.each(["PROFILE_PENDING", "ACTIVE"] as const)(
		"%s: only deactivating is offered, and only after confirming",
		async (status) => {
			api.deactivateCoach.mockResolvedValue(withStatus("INACTIVE"));
			const onChange = show(withStatus(status));
			expect(screen.queryByRole("button", { name: "Reenviar convite" })).toBeNull();

			await userEvent.click(screen.getByRole("button", { name: "Desativar" }));
			expect(api.deactivateCoach).not.toHaveBeenCalled();
			expect(screen.getByText(/deixa de poder entrar/)).toBeInTheDocument();

			await userEvent.click(
				screen.getAllByRole("button", { name: "Desativar" }).at(-1) as HTMLElement,
			);

			expect(api.deactivateCoach).toHaveBeenCalledWith("c1");
			expect(onChange).toHaveBeenCalledWith(withStatus("INACTIVE"));
		},
	);

	it("reactivates an inactive coach", async () => {
		api.reactivateCoach.mockResolvedValue(withStatus("ACTIVE"));
		show(withStatus("INACTIVE", { active: false }));

		expect(screen.getByText("Inativo")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Reativar" }));

		expect(api.reactivateCoach).toHaveBeenCalledWith("c1");
	});

	it("shows the server's reason when an action fails, and keeps the coach as is", async () => {
		api.inviteCoach.mockRejectedValue(new Error("Já existe um treinador com este email"));
		const onChange = show(coach());

		await userEvent.click(screen.getByRole("button", { name: "Enviar convite" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Já existe um treinador com este email",
		);
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByRole("button", { name: "Enviar convite" })).toBeEnabled();
	});
});
