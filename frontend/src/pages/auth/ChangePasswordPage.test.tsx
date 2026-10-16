import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NewPasswordChallenge } from "../../auth/AuthContext";
import { ChangePasswordPage } from "./ChangePasswordPage";

const auth = vi.hoisted(() => ({
	completeNewPassword: vi.fn(),
	challenge: null as NewPasswordChallenge | null,
}));
const navigate = vi.hoisted(() => vi.fn());

vi.mock("../../auth/AuthContext", () => ({
	useAuth: () => ({
		completeNewPassword: auth.completeNewPassword,
		newPasswordChallenge: auth.challenge,
	}),
}));

vi.mock("react-router", async () => {
	const actual = await vi.importActual("react-router");
	return { ...actual, useNavigate: () => navigate };
});

const PASSWORD = "uma-palavra-passe-longa";

function show() {
	render(
		<MemoryRouter>
			<ChangePasswordPage />
		</MemoryRouter>,
	);
}

async function fillPasswords(password = PASSWORD, confirm = PASSWORD) {
	await userEvent.type(screen.getByLabelText("Nova palavra-passe"), password);
	await userEvent.type(screen.getByLabelText("Confirmar palavra-passe"), confirm);
}

beforeEach(() => {
	auth.completeNewPassword.mockReset().mockResolvedValue(undefined);
	navigate.mockReset();
	auth.challenge = null;
});

afterEach(() => {
	cleanup();
});

describe("ChangePasswordPage", () => {
	it("should render password and confirm password fields", () => {
		show();

		expect(screen.getByLabelText("Nova palavra-passe")).toBeInTheDocument();
		expect(screen.getByLabelText("Confirmar palavra-passe")).toBeInTheDocument();
	});

	it("should render title, description and submit button", () => {
		show();

		expect(screen.getAllByText("Alterar palavra-passe").length).toBeGreaterThan(0);
		expect(
			screen.getAllByText(/É necessário definir uma nova palavra-passe/).length,
		).toBeGreaterThan(0);
		expect(screen.getAllByText("Definir palavra-passe").length).toBeGreaterThan(0);
	});

	it("asks for no names when Cognito does not need them, and sends none", async () => {
		show();
		expect(screen.queryByLabelText("Nome próprio")).toBeNull();

		await fillPasswords();
		await userEvent.click(screen.getByRole("button", { name: "Definir palavra-passe" }));

		expect(auth.completeNewPassword).toHaveBeenCalledWith(PASSWORD, {});
		expect(navigate).toHaveBeenCalledWith("/login", { replace: true });
	});

	it("asks for the names Cognito requires, prefilled with what it knows, and sends them", async () => {
		auth.challenge = {
			requiredAttributes: ["given_name", "family_name"],
			known: { given_name: "Rita", email: "rita@adcca.pt" },
		};
		show();

		expect(screen.getByLabelText("Nome próprio")).toHaveValue("Rita");
		expect(screen.getByLabelText("Apelido")).toHaveValue("");

		await userEvent.type(screen.getByLabelText("Apelido"), "  da Costa ");
		await fillPasswords();
		await userEvent.click(screen.getByRole("button", { name: "Definir palavra-passe" }));

		expect(auth.completeNewPassword).toHaveBeenCalledWith(PASSWORD, {
			given_name: "Rita",
			family_name: "da Costa",
		});
	});

	it("asks only for the family name when that is all that is required", () => {
		auth.challenge = { requiredAttributes: ["family_name"], known: {} };
		show();

		expect(screen.queryByLabelText("Nome próprio")).toBeNull();
		expect(screen.getByLabelText("Apelido")).toBeInTheDocument();
	});

	it("does not continue with a blank required name", async () => {
		auth.challenge = {
			requiredAttributes: ["given_name", "family_name"],
			known: { given_name: "Rita" },
		};
		show();

		await userEvent.type(screen.getByLabelText("Apelido"), "   ");
		await fillPasswords();
		await userEvent.click(screen.getByRole("button", { name: "Definir palavra-passe" }));

		expect(screen.getByRole("alert")).toHaveTextContent("Indique o nome próprio e o apelido");
		expect(auth.completeNewPassword).not.toHaveBeenCalled();
	});

	it("does not continue when the passwords differ or are too short", async () => {
		show();

		await fillPasswords(PASSWORD, "outra-coisa-qualquer");
		await userEvent.click(screen.getByRole("button", { name: "Definir palavra-passe" }));
		expect(screen.getByRole("alert")).toHaveTextContent("não coincidem");

		await userEvent.clear(screen.getByLabelText("Nova palavra-passe"));
		await userEvent.clear(screen.getByLabelText("Confirmar palavra-passe"));
		await fillPasswords("curta", "curta");
		await userEvent.click(screen.getByRole("button", { name: "Definir palavra-passe" }));

		expect(auth.completeNewPassword).not.toHaveBeenCalled();
	});

	it("shows why Cognito refused and stays on the page", async () => {
		auth.completeNewPassword.mockRejectedValue(new Error("Password does not conform to policy"));
		show();

		await fillPasswords();
		await userEvent.click(screen.getByRole("button", { name: "Definir palavra-passe" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Password does not conform to policy",
		);
		expect(navigate).not.toHaveBeenCalled();
	});
});
