import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForgotPasswordPage } from "./ForgotPasswordPage";

const auth = vi.hoisted(() => ({
	user: null as null | { isAdmin: boolean; isCoach: boolean },
	requestPasswordReset: vi.fn(),
	confirmPasswordReset: vi.fn(),
}));

vi.mock("../../auth/AuthContext", () => ({ useAuth: () => auth }));

const PASSWORD = "uma-palavra-passe-longa";

function show(state?: { email: string }) {
	render(
		<MemoryRouter initialEntries={[{ pathname: "/recuperar-password", state }]}>
			<Routes>
				<Route path="/recuperar-password" element={<ForgotPasswordPage />} />
				<Route path="/login" element={<p>login page</p>} />
				<Route path="/admin" element={<p>admin panel</p>} />
				<Route path="/treinador" element={<p>coach panel</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

async function askForCode(email = "rita@adcca.pt") {
	await userEvent.type(screen.getByLabelText("Email"), email);
	await userEvent.click(screen.getByRole("button", { name: "Enviar código" }));
}

async function fillReset(password = PASSWORD, confirm = PASSWORD) {
	await userEvent.type(screen.getByLabelText("Código"), "123456");
	await userEvent.type(screen.getByLabelText("Nova palavra-passe"), password);
	await userEvent.type(screen.getByLabelText("Confirmar palavra-passe"), confirm);
	await userEvent.click(screen.getByRole("button", { name: "Definir palavra-passe" }));
}

beforeEach(() => {
	auth.user = null;
	auth.requestPasswordReset.mockReset().mockResolvedValue({ status: "SENT" });
	auth.confirmPasswordReset.mockReset().mockResolvedValue({ status: "SUCCESS" });
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe("ForgotPasswordPage", () => {
	it("prefills the email typed on the login form", () => {
		show({ email: " rita@adcca.pt " });
		expect(screen.getByLabelText("Email")).toHaveValue("rita@adcca.pt");
	});

	it("asks for a code and shows the same notice for any address, then the code step", async () => {
		show();
		await askForCode();

		expect(auth.requestPasswordReset).toHaveBeenCalledWith("rita@adcca.pt");
		expect(screen.getByRole("status")).toHaveTextContent(
			"Se existir uma conta com este email, enviámos um código.",
		);
		expect(screen.getByRole("status")).toHaveTextContent("peça um novo convite à ADCCA");
		expect(screen.getByLabelText("Código")).toBeInTheDocument();
	});

	it("stays on the email step when too many codes were asked for", async () => {
		auth.requestPasswordReset.mockResolvedValue({ status: "RATE_LIMITED" });
		show();
		await askForCode();

		expect(screen.getByRole("alert")).toHaveTextContent("Demasiadas tentativas");
		expect(screen.queryByLabelText("Código")).not.toBeInTheDocument();
	});

	it("stays on the email step on any other failure", async () => {
		auth.requestPasswordReset.mockResolvedValue({ status: "ERROR" });
		show();
		await askForCode();

		expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível concluir o pedido");
	});

	it("lets someone who already has a code skip straight to it, without claiming one was sent", async () => {
		show();
		await userEvent.click(screen.getByRole("button", { name: "Já tenho um código" }));

		expect(auth.requestPasswordReset).not.toHaveBeenCalled();
		expect(screen.getByLabelText("Código")).toBeInTheDocument();
		expect(screen.queryByRole("status")).not.toBeInTheDocument();
	});

	it("sends the code and new password, then goes to the login page", async () => {
		show();
		await askForCode();
		await fillReset();

		expect(auth.confirmPasswordReset).toHaveBeenCalledWith("rita@adcca.pt", "123456", PASSWORD);
		expect(await screen.findByText("login page")).toBeInTheDocument();
	});

	it("does not call Cognito when the passwords differ", async () => {
		show();
		await askForCode();
		await fillReset(PASSWORD, `${PASSWORD}x`);

		expect(screen.getByRole("alert")).toHaveTextContent("As palavras-passe não coincidem");
		expect(auth.confirmPasswordReset).not.toHaveBeenCalled();
	});

	it("does not call Cognito when the password is too short", async () => {
		show();
		await askForCode();
		const form = screen.getByLabelText("Código").closest("form") as HTMLFormElement;
		await userEvent.type(screen.getByLabelText("Código"), "123456");
		await userEvent.type(screen.getByLabelText("Nova palavra-passe"), "curta");
		await userEvent.type(screen.getByLabelText("Confirmar palavra-passe"), "curta");
		// jsdom skips the browser's minLength check on submit(); fire the event directly.
		fireEvent.submit(form);

		expect(await screen.findByRole("alert")).toHaveTextContent("pelo menos 12 caracteres");
		expect(auth.confirmPasswordReset).not.toHaveBeenCalled();
	});

	it.each([
		["CODE_INVALID", "Código inválido"],
		["CODE_EXPIRED", "O código expirou"],
		["RATE_LIMITED", "Demasiadas tentativas"],
		["WEAK_PASSWORD", "maiúsculas, minúsculas e algarismos"],
		["ERROR", "Não foi possível concluir o pedido"],
	])("shows a message for %s and stays on the page", async (status, message) => {
		auth.confirmPasswordReset.mockResolvedValue({ status });
		show();
		await askForCode();
		await fillReset();

		expect(await screen.findByRole("alert")).toHaveTextContent(message);
		expect(screen.queryByText("login page")).not.toBeInTheDocument();
	});

	it("waits 60 seconds before another code can be asked for", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		show();
		await askForCode();

		const resend = screen.getByRole("button", { name: /Reenviar código/ });
		expect(resend).toBeDisabled();
		expect(resend).toHaveTextContent("60 s");

		// One second at a time: each tick schedules the next only after React has re-rendered.
		for (let second = 0; second < 60; second++) {
			await act(async () => {
				await vi.advanceTimersByTimeAsync(1000);
			});
		}
		expect(screen.getByRole("button", { name: "Reenviar código" })).toBeEnabled();

		await userEvent.click(screen.getByRole("button", { name: "Reenviar código" }));
		expect(auth.requestPasswordReset).toHaveBeenCalledTimes(2);
		expect(screen.getByRole("button", { name: /Reenviar código/ })).toBeDisabled();
	});

	it("goes back to the email step to change the address", async () => {
		show();
		await askForCode();
		await userEvent.click(screen.getByRole("button", { name: "Mudar de email" }));

		expect(screen.getByRole("button", { name: "Enviar código" })).toBeInTheDocument();
	});

	it.each([
		[{ isAdmin: true, isCoach: false }, "admin panel"],
		[{ isAdmin: false, isCoach: true }, "coach panel"],
	])("sends someone already signed in to their panel", (user, panel) => {
		auth.user = user;
		show();
		expect(screen.getByText(panel)).toBeInTheDocument();
	});
});
