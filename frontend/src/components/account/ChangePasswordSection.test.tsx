import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChangePasswordSection } from "@/components/account/ChangePasswordSection";

const auth = vi.hoisted(() => ({ changePassword: vi.fn() }));

vi.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ changePassword: auth.changePassword }) }));

const NEW_PASSWORD = "uma-palavra-passe-longa";

async function fill(current = "antiga-palavra-passe", next = NEW_PASSWORD, confirm = NEW_PASSWORD) {
	await userEvent.type(screen.getByLabelText("Palavra-passe atual"), current);
	await userEvent.type(screen.getByLabelText("Nova palavra-passe"), next);
	await userEvent.type(screen.getByLabelText("Confirmar nova palavra-passe"), confirm);
}

beforeEach(() => {
	auth.changePassword.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
	cleanup();
});

describe("ChangePasswordSection", () => {
	it("changes the password and clears the form", async () => {
		render(<ChangePasswordSection />);

		await fill();
		await userEvent.click(screen.getByRole("button", { name: "Alterar palavra-passe" }));

		expect(auth.changePassword).toHaveBeenCalledWith("antiga-palavra-passe", NEW_PASSWORD);
		expect(await screen.findByText(/alterada com sucesso/i)).toBeInTheDocument();
		expect(screen.getByLabelText("Nova palavra-passe")).toHaveValue("");
	});

	it("does not send two different new passwords", async () => {
		render(<ChangePasswordSection />);

		await fill("antiga-palavra-passe", NEW_PASSWORD, "outra-palavra-passe-longa");
		await userEvent.click(screen.getByRole("button", { name: "Alterar palavra-passe" }));

		expect(auth.changePassword).not.toHaveBeenCalled();
		expect(screen.getByText(/não coincidem/i)).toBeInTheDocument();
	});

	it("shows why the change failed", async () => {
		auth.changePassword.mockRejectedValue(new Error("Palavra-passe atual incorreta"));
		render(<ChangePasswordSection />);

		await fill();
		await userEvent.click(screen.getByRole("button", { name: "Alterar palavra-passe" }));

		expect(await screen.findByText("Palavra-passe atual incorreta")).toBeInTheDocument();
	});
});
