import { describe, expect, it } from "vitest";
import { cognitoMessage } from "./cognitoErrors";

const cognito = (code: string, message = "") => Object.assign(new Error(message), { code });

describe("cognitoMessage", () => {
	it("never shows Cognito's English text", () => {
		expect(
			cognitoMessage(cognito("NotAuthorizedException", "Incorrect username or password."), "x"),
		).toBe("Email ou palavra-passe incorretos.");
		expect(cognitoMessage(cognito("InvalidPasswordException"), "x")).toMatch(/12 caracteres/);
	});

	it("answers an unknown user like a wrong password", () => {
		expect(cognitoMessage(cognito("UserNotFoundException"), "x")).toBe(
			cognitoMessage(cognito("NotAuthorizedException"), "x"),
		);
	});

	it("tells too many attempts apart", () => {
		expect(
			cognitoMessage(cognito("NotAuthorizedException", "Password attempts exceeded"), "x"),
		).toMatch(/Demasiadas tentativas/);
	});

	it("falls back for anything else", () => {
		expect(cognitoMessage(cognito("InternalErrorException", "boom"), "Erro")).toBe("Erro");
	});
});
